import { notFound } from 'next/navigation';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Badge, Card, Empty, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, naira } from '@/lib/format';
import { PayButton } from '@/components/portal/pay-button';
import Link from 'next/link';
import { createInvoice, setInvoiceStatus } from '../actions';

interface Invoice {
  id: string;
  number: string;
  description: string;
  amount_ngn: number;
  status: string;
  issued_on: string;
  due_on: string | null;
  paid_on: string | null;
}

export default async function InvoicesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile, project } = await getProject(id);
  const staff = isStaffRole(profile.role);
  if (!staff && profile.role !== 'customer') notFound();
  const returnTo = `/app/projects/${id}/invoices`;

  const [{ data }, { data: payData }, { data: approvalData }] = await Promise.all([
    supabase.from('invoices').select('*').eq('project_id', id).order('issued_on', { ascending: false }),
    supabase.from('payments').select('id, reference, amount_ngn, status, channel, paid_at, created_at, test_mode, invoice:invoices(number, description)').eq('project_id', id).order('created_at', { ascending: false }),
    supabase.from('approvals').select('amount_ngn, status').eq('project_id', id).eq('kind', 'payment_request'),
  ]);
  const payments = (payData ?? []) as unknown as { id: string; reference: string; amount_ngn: number; status: string; channel: string | null; paid_at: string | null; created_at: string; test_mode: boolean; invoice: { number: string; description: string } | null }[];
  const approvedForContractor = ((approvalData ?? []) as { amount_ngn: number | null; status: string }[]).filter((a) => a.status === 'approved').reduce((s, a) => s + Number(a.amount_ngn ?? 0), 0);
  const owner = profile.role === 'customer';
  const invoices = (data ?? []) as Invoice[];
  const live = invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft');
  const paid = live.filter((i) => i.status === 'paid').reduce((s, i) => s + Number(i.amount_ngn), 0);
  const outstanding = live.filter((i) => i.status !== 'paid').reduce((s, i) => s + Number(i.amount_ngn), 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Plumbline fee (agreed)" value={naira(project.fee_ngn)} sub="Inspections and plan instalments" tone="navy" />
        <StatCard label="Paid" value={naira(paid)} tone="green" bar={project.fee_ngn ? (paid / project.fee_ngn) * 100 : undefined} />
        <StatCard label="Due now" value={naira(outstanding)} sub={outstanding ? 'Pay online by card, bank transfer or USSD' : 'Nothing outstanding'} tone="orange" />
      </div>

      {owner && live.some((i) => i.status !== 'paid') && (
        <Card title="Due now">
          <ul className="divide-y divide-line">
            {live.filter((i) => i.status !== 'paid').map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{i.description}</p>
                  <p className="text-xs text-muted">{i.number}{i.due_on ? ` · due ${fmtDate(i.due_on)}` : ''}{i.status === 'overdue' ? ' · overdue' : ''}</p>
                </div>
                <b className="font-display text-lg text-navy">{naira(i.amount_ngn)}</b>
                <PayButton invoiceId={i.id} label={`Pay ${naira(i.amount_ngn, true)}`} />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Payments are handled securely by Paystack. Plumbline never sees your card details.</p>
        </Card>
      )}

      <Card title="Invoices" bodyClassName="p-0">
        <p className="border-b border-line px-5 py-3 text-xs text-muted">
          These are Plumbline’s own fees only. Payments to your contractor are made by you directly and are not invoiced here.
        </p>
        {invoices.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Invoice</th><th>Description</th><th>Issued</th><th>Due</th><th className="text-right">Amount</th><th>Status</th>{staff && <th />}</tr>
              </thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="font-mono text-xs">{i.number}</td>
                    <td>{i.description}</td>
                    <td className="whitespace-nowrap">{fmtDate(i.issued_on)}</td>
                    <td className="whitespace-nowrap">{fmtDate(i.due_on)}</td>
                    <td className="text-right font-semibold">{naira(i.amount_ngn)}</td>
                    <td><Badge status={i.status} />{i.paid_on && <span className="ml-2 text-xs text-muted">{fmtDate(i.paid_on)}</span>}</td>
                    {staff && (
                      <td>
                        <form action={setInvoiceStatus} className="flex gap-1.5">
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <input type="hidden" name="invoice_id" value={i.id} />
                          <select name="status" defaultValue={i.status} className="input py-1 text-xs">
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="paid">Paid</option>
                            <option value="overdue">Overdue</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                          <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Set</SubmitButton>
                        </form>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No invoices yet" /></div>
        )}
      </Card>

      {staff && (
        <Card title="New invoice">
          <form action={createInvoice} className="grid gap-4 sm:grid-cols-4">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="project_id" value={id} />
            <label className="block sm:col-span-2">
              <span className="field-label">Description</span>
              <input name="description" className="input" placeholder="Milestone inspection plan — instalment 2 of 4" required />
            </label>
            <label className="block">
              <span className="field-label">Amount (₦)</span>
              <input name="amount_ngn" inputMode="numeric" className="input" required />
            </label>
            <label className="block">
              <span className="field-label">Due date</span>
              <input name="due_on" type="date" className="input" />
            </label>
            <label className="block">
              <span className="field-label">Status</span>
              <select name="status" className="input">
                <option value="sent">Send to owner now</option>
                <option value="draft">Save as draft</option>
              </select>
            </label>
            <div className="flex items-end sm:col-span-3"><SubmitButton>Create invoice</SubmitButton></div>
          </form>
        </Card>
      )}
      <Card title="Online payments" bodyClassName="p-0">
        {payments.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Date</th><th>Invoice</th><th>Reference</th><th>Method</th><th className="text-right">Amount</th><th>Result</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap">{fmtDate(p.paid_at ?? p.created_at)}</td>
                    <td>{p.invoice?.number} <span className="text-muted">{p.invoice?.description}</span></td>
                    <td className="font-mono text-xs">{p.reference}{p.test_mode && <span className="ml-1 text-violet-700">test</span>}</td>
                    <td>{p.channel ? p.channel.replace(/_/g, ' ') : '—'}</td>
                    <td className="text-right font-semibold">{naira(p.amount_ngn)}</td>
                    <td><Badge status={p.status === 'success' ? 'paid' : p.status === 'pending' ? 'pending' : 'cancelled'}>{p.status === 'success' ? 'Paid' : p.status === 'pending' ? 'Waiting' : 'Not completed'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">No online payments yet.</p>
        )}
      </Card>

      {(owner || staff) && (
        <Card title="Payments to your contractor">
          <p className="text-sm">Plumbline never holds your building money. You pay your contractor directly and record it, so your spending stays in one place.</p>
          <div className="mt-4 flex flex-wrap items-center gap-6 text-sm">
            <span>Approved by you: <b>{naira(approvedForContractor)}</b></span>
            <Link href={`/app/projects/${id}/approvals`} className="btn btn-outline btn-sm">Approvals</Link>
            <Link href={`/app/projects/${id}/expenses`} className="btn btn-outline btn-sm">Record a payment</Link>
          </div>
        </Card>
      )}
    </div>
  );
}
