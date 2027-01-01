import Link from 'next/link';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { settlePayment, PaymentUnavailable } from '@/lib/paystack';
import { createAdminClient } from '@/lib/supabase/admin';
import { naira } from '@/lib/format';

export const metadata = { title: 'Payment' };
export const dynamic = 'force-dynamic';

/** Paystack sends the payer back here with ?reference=…; we confirm with Paystack before showing "paid". */
export default async function PaymentReturn({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const { user } = await requireUser();
  const sp = await searchParams;
  const reference = String(sp.reference ?? sp.trxref ?? '');
  const admin = createAdminClient();
  const { data: pay } = await admin.from('payments').select('payer_id, project_id, amount_ngn, status').eq('reference', reference).maybeSingle();
  if (!pay || pay.payer_id !== user.id) {
    return <Result tone="bad" title="Payment not found" text="We couldn’t find that payment. If money left your account, contact us with your Paystack receipt." />;
  }
  let outcome: Awaited<ReturnType<typeof settlePayment>> = 'pending';
  try {
    outcome = await settlePayment(reference);
  } catch (e) {
    if (!(e instanceof PaymentUnavailable)) throw e;
  }
  const back = `/app/projects/${pay.project_id}/invoices`;
  if (outcome === 'success') return <Result tone="ok" title={`${naira(pay.amount_ngn)} received`} text="Thank you. Your receipt is in Payments and Paystack has emailed you a copy." href={back} />;
  if (outcome === 'failed') return <Result tone="bad" title="Payment didn’t go through" text="No money was taken. You can try again from Payments." href={back} />;
  return <Result tone="wait" title="Waiting for confirmation" text="Your bank hasn’t confirmed yet. This page updates when you refresh; we’ll also mark the invoice paid automatically when Paystack tells us." href={back} />;
}

function Result({ tone, title, text, href }: { tone: 'ok' | 'bad' | 'wait'; title: string; text: string; href?: string }) {
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'bad' ? XCircle : Clock;
  return (
    <div className="mx-auto mt-10 max-w-md card p-8 text-center">
      <Icon className={`mx-auto h-12 w-12 ${tone === 'ok' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : 'text-amber-600'}`} aria-hidden="true" />
      <h1 className="mt-4 text-xl font-bold text-navy">{title}</h1>
      <p className="mt-2 text-sm text-muted">{text}</p>
      <Link href={href ?? '/app'} className="btn btn-primary mt-6">Back to Payments</Link>
    </div>
  );
}
