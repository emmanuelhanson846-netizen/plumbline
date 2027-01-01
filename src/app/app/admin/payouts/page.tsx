import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, Field, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, naira, titleCase } from '@/lib/format';
import { earningsSummary, type Earning, type Withdrawal } from '@/lib/professional';
import { addEarning, clearEarning, settleWithdrawal } from '../manage-actions';

export const metadata = { title: 'Payouts' };
type E = Earning & { partner_id: string };
type W = Withdrawal & { partner_id: string; note?: string | null };

export default async function PayoutsPage() {
  const { supabase } = await requirePermission('finance');
  const [{ data: partners }, { data: e }, { data: w }, { data: projects }] = await Promise.all([
    supabase.from('partners').select('id, full_name, partner_type, profile_id, status, suspended_at').order('full_name'),
    supabase.from('professional_earnings').select('*').order('earned_on', { ascending: false }),
    supabase.from('professional_withdrawals').select('*').order('requested_at', { ascending: false }),
    supabase.from('projects').select('id, code, title').order('code'),
  ]);
  const people = (partners ?? []) as { id: string; full_name: string; partner_type: string; profile_id: string | null; status: string; suspended_at: string | null }[];
  const earnings = (e ?? []) as E[], withdrawals = (w ?? []) as W[];
  const name = new Map(people.map((p) => [p.id, p.full_name]));
  const rows = people.map((p) => ({ ...p, ...earningsSummary(earnings.filter((x) => x.partner_id === p.id), withdrawals.filter((x) => x.partner_id === p.id)) })).filter((p) => p.jobs);
  const total = (k: 'available' | 'processing' | 'clearing' | 'paid') => rows.reduce((s, r) => s + r[k], 0);
  const asking = withdrawals.filter((x) => x.status === 'processing');
  const uncleared = earnings.filter((x) => x.status === 'pending');

  return (
    <div className="space-y-6">
      <PageHeader title="Payouts" subtitle="What Plumbline owes each professional. Send the money from your bank, then record the reference here." actions={<a href="/api/admin/export/payouts" className="btn btn-outline">Export CSV</a>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Asked for, to pay now" value={naira(total('processing'))} sub={`${asking.length} withdrawal${asking.length === 1 ? '' : 's'}`} tone="orange" />
        <StatCard label="Cleared, not asked for" value={naira(total('available'))} tone="blue" />
        <StatCard label="Work not cleared yet" value={naira(total('clearing'))} tone="gold" />
        <StatCard label="Paid so far" value={naira(total('paid'))} tone="green" />
      </div>
      <Card title="Withdrawals to pay" bodyClassName="p-0">
        {asking.length ? (
          <ul className="divide-y divide-line">
            {asking.map((x) => (
              <li key={x.id} className="grid items-center gap-3 px-5 py-4 lg:grid-cols-[1fr_auto]">
                <p className="text-sm"><b>{name.get(x.partner_id)}</b>, {naira(x.amount_ngn)}<span className="block text-xs text-muted">{x.destination} · {x.reference} · asked {fmtDate(x.requested_at)}</span></p>
                <form action={settleWithdrawal} className="flex flex-wrap gap-2">
                  <input type="hidden" name="withdrawal_id" value={x.id} />
                  <input name="note" className="input w-60 py-1.5 text-sm" placeholder="Bank reference, or why it failed" aria-label="Bank reference, or why it failed" required maxLength={300} />
                  <SubmitButton name="status" value="paid" className="btn btn-primary btn-sm" pendingText="…">Mark as paid</SubmitButton>
                  <SubmitButton name="status" value="failed" className="btn btn-outline btn-sm" pendingText="…">Failed</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : <div className="p-5"><Empty title="No withdrawals waiting" /></div>}
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Work to clear" bodyClassName="p-0">
          {uncleared.length ? (
            <ul className="divide-y divide-line">
              {uncleared.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span><b>{name.get(x.partner_id)}</b>, {naira(x.amount_ngn)}<span className="block text-xs text-muted">{x.service}, {x.project_title}</span></span>
                  <form action={clearEarning}><input type="hidden" name="earning_id" value={x.id} /><SubmitButton className="btn btn-outline btn-sm" pendingText="…">Clear</SubmitButton></form>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-6 text-sm text-muted">All work is cleared.</p>}
        </Card>
        <Card title="Add a fee owed">
          <form action={addEarning} className="grid gap-4 sm:grid-cols-2">
            <Field label="Professional"><select name="partner_id" className="input" required defaultValue=""><option value="" disabled>Choose</option>{people.filter((p) => p.profile_id && p.status === 'verified').map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></Field>
            <Field label="Project"><select name="project_id" className="input" required defaultValue=""><option value="" disabled>Choose</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.code}: {p.title}</option>)}</select></Field>
            <Field label="Work done"><input name="service" className="input" required maxLength={160} /></Field>
            <Field label="Fee (₦)"><input name="amount_ngn" inputMode="numeric" className="input" required /></Field>
            <div><SubmitButton>Add fee</SubmitButton></div>
          </form>
        </Card>
      </div>
      <Card title="By professional" bodyClassName="overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Professional</th><th className="text-right">Earned</th><th className="text-right">Paid</th><th className="text-right">Asked for</th><th className="text-right">Can withdraw</th><th className="text-right">Not cleared</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td className="font-medium">{r.full_name} {r.suspended_at && <Badge tone="red">Suspended</Badge>}<p className="text-xs font-normal text-muted">{titleCase(r.partner_type)}</p></td><td className="text-right">{naira(r.lifetime)}</td><td className="text-right">{naira(r.paid)}</td><td className="text-right">{naira(r.processing)}</td><td className="text-right font-semibold">{naira(r.available)}</td><td className="text-right">{naira(r.clearing)}</td></tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}
