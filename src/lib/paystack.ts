import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createAdminClient } from './supabase/admin';

/**
 * Paystack, for Plumbline's own invoices only (https://paystack.com/docs).
 *   POST /transaction/initialize  → a checkout link
 *   GET  /transaction/verify/:ref → the source of truth before anything is marked paid
 *
 * PAYSTACK_MODE:
 *   live / test – real Paystack calls with your live or test secret key
 *   offline     – no network: a stand-in checkout so you can click through locally.
 *                 Refused when NODE_ENV is production.
 */
export type PayMode = 'live' | 'test' | 'offline';

export function payMode(): PayMode {
  const m = (process.env.PAYSTACK_MODE ?? '').toLowerCase();
  const prod = process.env.NODE_ENV === 'production';
  if (m === 'live' || m === 'test') return m;
  if (m === 'offline' && !prod) return 'offline';
  if (!process.env.PAYSTACK_SECRET_KEY && !prod) return 'offline';
  return process.env.PAYSTACK_SECRET_KEY?.startsWith('sk_test_') ? 'test' : 'live';
}

export class PaymentUnavailable extends Error {}

async function paystack<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaymentUnavailable('Online payments are not set up yet.');
  let res: Response;
  try {
    res = await fetch('https://api.paystack.co' + path, {
      ...init,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new PaymentUnavailable('Paystack didn’t respond. Please try again.');
  }
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status || !body.data) throw new PaymentUnavailable(body?.message ?? 'Paystack refused the request.');
  return body.data;
}

export const newReference = (code: string) => `PLB-${code.replace(/[^A-Z0-9]/gi, '')}-${randomBytes(5).toString('hex').toUpperCase()}`;

export async function initializeCheckout(opts: { email: string; amountNgn: number; reference: string; callbackUrl: string; invoiceNumber: string }) {
  const data = await paystack<{ authorization_url: string; reference: string }>('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: opts.email,
      amount: Math.round(opts.amountNgn * 100), // kobo
      currency: 'NGN',
      reference: opts.reference,
      callback_url: opts.callbackUrl,
      metadata: { invoice: opts.invoiceNumber, purpose: 'Plumbline invoice' },
    }),
  });
  return data.authorization_url;
}

interface Verified { status: string; amount: number; currency: string; channel?: string; paid_at?: string; reference: string }

/**
 * Settles a payment by reference. Safe to call many times (callback page, webhook, retries):
 * it only marks the invoice paid when Paystack confirms success for the exact amount.
 */
export async function settlePayment(reference: string, opts: { offlineTest?: boolean } = {}): Promise<'success' | 'failed' | 'pending' | 'unknown'> {
  const admin = createAdminClient();
  const { data: pay } = await admin.from('payments').select('*').eq('reference', reference).maybeSingle();
  if (!pay) return 'unknown';
  if (pay.status === 'success') return 'success';

  let v: Verified;
  if (opts.offlineTest) {
    if (payMode() !== 'offline' || !pay.test_mode) return 'unknown';
    v = { status: 'success', amount: pay.amount_ngn * 100, currency: 'NGN', channel: 'test', paid_at: new Date().toISOString(), reference };
  } else {
    v = await paystack<Verified>(`/transaction/verify/${encodeURIComponent(reference)}`);
  }

  if (v.status === 'success' && v.currency === 'NGN' && v.amount === pay.amount_ngn * 100) {
    const paidAt = v.paid_at ?? new Date().toISOString();
    const { error } = await admin
      .from('payments')
      .update({ status: 'success', channel: v.channel ?? null, paid_at: paidAt })
      .eq('id', pay.id)
      .neq('status', 'success');
    if (error && !/payments_one_success/.test(error.message)) throw error;
    await admin.from('invoices').update({ status: 'paid', paid_on: paidAt.slice(0, 10) }).eq('id', pay.invoice_id);
    await admin.from('activity').insert({
      project_id: pay.project_id, actor_id: pay.payer_id, kind: 'payment',
      message: `Invoice paid online (${v.channel ?? 'Paystack'})`,
    });
    return 'success';
  }
  if (v.status === 'failed' || v.status === 'abandoned') {
    await admin.from('payments').update({ status: v.status }).eq('id', pay.id).eq('status', 'pending');
    return 'failed';
  }
  return 'pending';
}

const safeEqualHex = (a: string, b: string) => {
  const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
};

/**
 * Checks a webhook really came from Paystack. Supports the current `Paystack-Signature`
 * header (t=…,v1=whk_…:hex, HMAC-SHA512 of "t.body" with the whsec_ signing secret, 5-minute window)
 * and the older `X-Paystack-Signature` (HMAC-SHA512 of the body with the secret key).
 */
export function verifyWebhook(rawBody: string, headers: Headers): boolean {
  const modern = headers.get('paystack-signature');
  const signing = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (modern && signing) {
    const parts = modern.split(',').map((p) => p.trim().split('='));
    const t = parts.find(([k]) => k === 't')?.[1];
    const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => (v ?? '').split(':').pop() ?? '');
    if (!t || !/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
    const expected = createHmac('sha512', signing).update(`${t}.${rawBody}`).digest('hex');
    return sigs.some((s) => /^[0-9a-f]{128}$/.test(s) && safeEqualHex(expected, s));
  }
  const legacy = headers.get('x-paystack-signature');
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (legacy && key && /^[0-9a-f]{128}$/.test(legacy)) {
    return safeEqualHex(createHmac('sha512', key).update(rawBody).digest('hex'), legacy);
  }
  return false;
}
