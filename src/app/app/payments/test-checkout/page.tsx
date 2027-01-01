import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { payMode, settlePayment } from '@/lib/paystack';
import { createAdminClient } from '@/lib/supabase/admin';
import { naira } from '@/lib/format';
import { SubmitButton } from '@/components/ui/submit-button';

export const metadata = { title: 'Test checkout' };
export const dynamic = 'force-dynamic';

async function completeTest(fd: FormData) {
  'use server';
  const { user } = await requireUser();
  const reference = String(fd.get('reference') ?? '');
  const admin = createAdminClient();
  const { data: pay } = await admin.from('payments').select('payer_id, project_id').eq('reference', reference).maybeSingle();
  if (!pay || pay.payer_id !== user.id) notFound();
  if (fd.get('outcome') === 'fail') {
    await admin.from('payments').update({ status: 'failed' }).eq('reference', reference).eq('status', 'pending');
  } else {
    await settlePayment(reference, { offlineTest: true });
  }
  redirect(`/app/payments/return?reference=${encodeURIComponent(reference)}`);
}

/** Only exists in offline mode (no Paystack keys, not production). Stands in for Paystack's checkout. */
export default async function TestCheckout({ searchParams }: { searchParams: Promise<{ reference?: string }> }) {
  if (payMode() !== 'offline') notFound();
  const { user } = await requireUser();
  const { reference = '' } = await searchParams;
  const { data: pay } = await createAdminClient().from('payments').select('payer_id, amount_ngn').eq('reference', reference).maybeSingle();
  if (!pay || pay.payer_id !== user.id) notFound();
  return (
    <div className="mx-auto mt-10 max-w-md card p-8">
      <p className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-800">
        Offline test mode: Paystack isn’t connected, so no money moves. Add your Paystack test keys to see the real checkout.
      </p>
      <h1 className="mt-5 text-xl font-bold text-navy">Pay {naira(pay.amount_ngn)}</h1>
      <p className="mt-1 font-mono text-xs text-muted">{reference}</p>
      <form action={completeTest} className="mt-6 flex gap-2">
        <input type="hidden" name="reference" value={reference} />
        <SubmitButton name="outcome" value="ok" className="btn btn-gold flex-1" pendingText="…">Complete test payment</SubmitButton>
        <SubmitButton name="outcome" value="fail" className="btn btn-outline" pendingText="…">Fail it</SubmitButton>
      </form>
    </div>
  );
}
