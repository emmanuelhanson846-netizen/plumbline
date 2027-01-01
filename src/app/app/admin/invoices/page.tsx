import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, Field, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, naira } from '@/lib/format';
import { setInvoiceStatus } from '../../projects/[id]/actions';
import { issueInvoice, requestRefund, settleRefund } from '../manage-actions';

interface Refund { id: string; amount_ngn: number; reason: string; status: string; created_at: string; provider_reference: string | null; invoice: { number: string } | null }
interface Payment { id: string; reference: string; amount_ngn: number; status: string; channel: string | null; created_at: string; test_mode: boolean; invoice: { number: string } | null }

interface Inv {
  id: string;
  number: string;
  description: string;
  amount_ngn: number;
  status: string;
  issued_on: string;
  due_on: string | null;
  paid_on: string | null;
  project: { id: string; title: string } | null;
}

export default async function AllInvoicesPage() {
  const { supabase } = await requirePermission('finance');
  const [{ data }, { data: refundRows }, { data: payRows }, { data: projects }] = await Promise.all([
    supabase.from('invoices').select('id, number, description, amount_ngn, status, issued_on, due_on, paid_on, project:projects(id, title)').order('issued_on', { ascending: false }),
    supabase.from('refunds').select('id, amount_ngn, reason, status, created_at, provider_reference, invoice:invoices(number)').order('created_at', { ascending: false }),
    supabase.from('payments').select('id, reference, amount_ngn, status, channel, created_at, test_mode, invoice:invoices(number)').order('created_at', { ascending: false }).limit(20),
    supabase.from('projects').select('id, code, title').order('code'),
  ]);
  const refunds = (refundRows ?? []) as unknown as Refund[];
  const payments = (payRows ?? []) as unknown as Payment[];
  const invoices = (data ?? []) as unknown as Inv[];
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + '01';

  const sum = (rows: Inv[]) => rows.reduce((s, i) => s + Number(i.amount_ngn), 0);
  const outstanding = invoices.filter((i) => i.status === 'sent' || i.status === 'overdue');
  const late = outstanding.filter((i) => i.due_on && i.due_on < today);
  const paidThisMonth = invoices.filter((i) => i.status === 'paid' && i.paid_on && i.paid_on >= monthStart);

  return (
    <div className="space-y-6">
      <PageHeader title="Invoices and refunds" subtitle="Plumbline’s own fees. Building money never passes through here." actions={<a href="/api/admin/export/invoices" className="btn btn-outline">Export CSV</a>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Collected this month" value={naira(sum(paidThisMonth))} tone="green" />
        <StatCard label="Outstanding" value={naira(sum(outstanding))} sub={`${outstanding.length} invoices`} tone="orange" />
        <StatCard label="Past due date" value={naira(sum(late))} sub={`${late.length} invoices — follow up`} tone="red" />
      </div>
      <Card title="Issue an invoice">
        <form action={issueInvoice} className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1.5fr_1.5fr_1fr_1fr_1fr_auto]">
          <Field label="Project"><select name="project_id" className="input" required defaultValue=""><option value="" disabled>Choose</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.code}: {p.title}</option>)}</select></Field>
          <Field label="For"><input name="description" className="input" placeholder="Instalment 4 of 4" required /></Field>
          <Field label="Amount (₦)"><input name="amount_ngn" inputMode="numeric" className="input" required /></Field>
          <Field label="Due date"><input name="due_on" type="date" className="input" required /></Field>
          <Field label="Send it now?"><select name="status" className="input"><option value="sent">Yes, issue it</option><option value="draft">No, save a draft</option></select></Field>
          <SubmitButton>Create</SubmitButton>
        </form>
      </Card>
      <Card title="All invoices" bodyClassName="p-0">
        {invoices.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Invoice</th><th>Project</th><th>Description</th><th>Issued</th><th>Due</th><th className="text-right">Amount</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="whitespace-nowrap font-mono text-xs">{i.number}</td>
                    <td className="min-w-40"><Link href={`/app/projects/${i.project?.id}/invoices`} className="hover:text-gold-600">{i.project?.title}</Link></td>
                    <td className="max-w-xs truncate">{i.description}</td>
                    <td className="whitespace-nowrap">{fmtDate(i.issued_on)}</td>
                    <td className={`whitespace-nowrap ${i.due_on && i.due_on < today && i.status !== 'paid' ? 'font-semibold text-red-600' : ''}`}>{fmtDate(i.due_on)}</td>
                    <td className="text-right font-semibold">{naira(i.amount_ngn)}</td>
                    <td><Badge status={i.status} /></td>
                    <td>
                      <form action={setInvoiceStatus} className="flex gap-1.5">
                        <input type="hidden" name="returnTo" value="/app/admin/invoices" />
                        <input type="hidden" name="invoice_id" value={i.id} /><input type="hidden" name="number" value={i.number} />
                        <select name="status" aria-label={`Status of ${i.number}`} defaultValue={i.status} className="input w-28 py-1 text-xs">
                          <option value="draft">Draft</option>
                          <option value="sent">Sent</option>
                          <option value="paid">Paid</option>
                          <option value="overdue">Overdue</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                        <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Set</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No invoices yet" /></div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Refunds">
          <form action={requestRefund} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1.6fr_auto]">
            <Field label="Invoice number"><input name="invoice_number" className="input py-1.5" placeholder="INV-0004" required /></Field>
            <Field label="Amount (₦)"><input name="amount_ngn" inputMode="numeric" className="input py-1.5" required /></Field>
            <Field label="Reason"><input name="reason" className="input py-1.5" required /></Field>
            <SubmitButton className="btn btn-outline">Add refund</SubmitButton>
          </form>
          <p className="mt-2 text-xs text-muted">This keeps the record. The money itself is sent from your Paystack dashboard.</p>
          <ul className="mt-4 divide-y divide-line">
            {refunds.map((r) => (
              <li key={r.id} className="space-y-2 py-3 text-sm">
                <p className="flex justify-between gap-3"><span><b>{naira(r.amount_ngn)}</b> on {r.invoice?.number}</span><Badge tone={r.status === 'completed' ? 'green' : r.status === 'declined' ? 'gray' : 'orange'}>{r.status === 'completed' ? 'Sent' : r.status === 'declined' ? 'Declined' : 'To send'}</Badge></p>
                <p className="text-xs text-muted">{r.reason} {r.provider_reference && `Reference ${r.provider_reference}.`} {fmtDate(r.created_at)}</p>
                {r.status === 'requested' && (
                  <form action={settleRefund} className="flex flex-wrap gap-2">
                    <input type="hidden" name="refund_id" value={r.id} />
                    <input name="provider_reference" aria-label="Paystack or bank reference" placeholder="Paystack or bank reference" className="input min-w-[10rem] flex-1 py-1.5 text-sm" />
                    <SubmitButton name="status" value="completed" className="btn btn-primary btn-sm" pendingText="…">Mark as sent</SubmitButton>
                    <SubmitButton name="status" value="declined" className="btn btn-outline btn-sm" pendingText="…">Decline</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Online payments" bodyClassName="p-0">
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Reference</th><th>Invoice</th><th>When</th><th className="text-right">Amount</th><th>Result</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}><td className="font-mono text-xs">{p.reference}{p.test_mode && <span className="block font-sans text-muted">test payment</span>}</td><td className="font-mono text-xs">{p.invoice?.number}</td><td className="whitespace-nowrap">{fmtDate(p.created_at)}</td><td className="text-right">{naira(p.amount_ngn)}</td><td><Badge tone={p.status === 'success' ? 'green' : p.status === 'pending' ? 'orange' : 'red'}>{p.status === 'success' ? 'Paid' : p.status === 'pending' ? 'Pending' : 'Failed'}</Badge></td></tr>
              ))}
            </tbody>
          </table></div>
          {!payments.length && <p className="px-5 py-6 text-sm text-muted">No online payments yet.</p>}
        </Card>
      </div>
    </div>
  );
}
