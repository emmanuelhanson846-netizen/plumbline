import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { initializeCheckout, newReference, payMode, PaymentUnavailable } from '@/lib/paystack';
import { isUuid } from '@/lib/uploads';

export const runtime = 'nodejs';

/** Starts paying one Plumbline invoice. Returns the checkout address to send the browser to. */
export async function POST(request: Request) {
  const { supabase, user, profile } = await getSession();
  if (!user || !profile) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (!isUuid(body.invoiceId)) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });

  // Read as the user: row-level security decides whether this is their invoice.
  const { data: inv } = await supabase
    .from('invoices')
    .select('id, number, amount_ngn, status, project_id, project:projects(code, customer_id)')
    .eq('id', body.invoiceId)
    .maybeSingle();
  const project = inv?.project as unknown as { code: string; customer_id: string } | null;
  if (!inv || !project || project.customer_id !== user.id) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
  if (!['sent', 'overdue'].includes(inv.status)) return NextResponse.json({ error: 'This invoice isn’t due for payment.' }, { status: 409 });

  const admin = createAdminClient();
  const { data: done } = await admin.from('payments').select('id').eq('invoice_id', inv.id).eq('status', 'success').maybeSingle();
  if (done) return NextResponse.json({ error: 'This invoice is already paid.' }, { status: 409 });

  const mode = payMode();
  const reference = newReference(project.code);
  const { error } = await admin.from('payments').insert({
    invoice_id: inv.id, project_id: inv.project_id, payer_id: user.id, reference,
    amount_ngn: inv.amount_ngn, test_mode: mode !== 'live',
  });
  if (error) return NextResponse.json({ error: 'Could not start the payment.' }, { status: 500 });

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  if (mode === 'offline') {
    return NextResponse.json({ url: `/app/payments/test-checkout?reference=${encodeURIComponent(reference)}` });
  }
  try {
    const url = await initializeCheckout({
      email: profile.email ?? user.email ?? '',
      amountNgn: Number(inv.amount_ngn),
      reference,
      callbackUrl: `${site}/app/payments/return`,
      invoiceNumber: inv.number,
    });
    return NextResponse.json({ url });
  } catch (e) {
    await admin.from('payments').update({ status: 'failed' }).eq('reference', reference);
    return NextResponse.json({ error: e instanceof PaymentUnavailable ? e.message : 'Could not start the payment.' }, { status: 502 });
  }
}
