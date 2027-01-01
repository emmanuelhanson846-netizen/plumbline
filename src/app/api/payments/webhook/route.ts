import { NextResponse } from 'next/server';
import { settlePayment, verifyWebhook } from '@/lib/paystack';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

/**
 * Paystack webhook. Set this address in Paystack: Settings > API Keys & Webhooks.
 * We verify the signature, then re-check the payment with Paystack's verify endpoint
 * before marking anything paid, so a forged or replayed event can't mark an invoice paid.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWebhook(raw, request.headers)) return new NextResponse('Invalid signature', { status: 401 });

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new NextResponse('Bad payload', { status: 400 });
  }
  const reference = event.data?.reference;
  if (event.event === 'charge.success' && typeof reference === 'string' && reference.startsWith('PLB-')) {
    try {
      await settlePayment(reference);
    } catch (e) {
      // Shown to admins on the System health page.
      await createAdminClient().from('system_events').insert({
        source: 'paystack_webhook', level: 'error', message: `Could not confirm payment ${reference.slice(0, 60)}: ${e instanceof Error ? e.message.slice(0, 200) : 'unknown error'}`,
      });
      // Answer 500 so Paystack retries later.
      return new NextResponse('Retry later', { status: 500 });
    }
  }
  return new NextResponse('ok', { status: 200 });
}
