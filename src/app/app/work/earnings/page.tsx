import { redirect } from 'next/navigation';
import { Wallet, Banknote, Clock, TrendingUp, Building2, ArrowDownToLine } from 'lucide-react';
import { getProfessional, earningsSummary, type Earning, type Withdrawal } from '@/lib/professional';
import { Badge, Card, StatCard, PageHeader, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { naira, fmtDate, titleCase } from '@/lib/format';
import { requestWithdrawal } from '../actions';

export const metadata = { title: 'Earnings' };

export default async function EarningsPage() {
  const { supabase, partnerId } = await getProfessional();
  if (!partnerId) redirect('/app');

  const [{ data: earnData }, { data: wdData }, { data: bank }] = await Promise.all([
    supabase.from('professional_earnings').select('*').eq('partner_id', partnerId).order('earned_on', { ascending: false }),
    supabase.from('professional_withdrawals').select('*').eq('partner_id', partnerId).order('requested_at', { ascending: false }),
    supabase.from('bank_accounts').select('*').eq('partner_id', partnerId).eq('is_default', true).maybeSingle(),
  ]);
  const earnings = (earnData ?? []) as Earning[];
  const withdrawals = (wdData ?? []) as Withdrawal[];
  const account = bank as null | { bank_name: string; account_name: string; account_number_masked: string };
  const s = earningsSummary(earnings, withdrawals);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Earnings"
        subtitle="Fees Plumbline pays you for completed work. Withdraw your available balance to your bank — construction money still goes directly from the owner to the contractor."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available to withdraw" value={naira(s.available)} icon={<Wallet className="h-5 w-5" />} tone="green" />
        <StatCard label="Clearing" value={naira(s.clearing)} sub="Completed, not yet cleared" icon={<Clock className="h-5 w-5" />} tone="orange" />
        <StatCard label="Paid out to date" value={naira(s.paid)} icon={<Banknote className="h-5 w-5" />} tone="navy" />
        <StatCard label="Lifetime earned" value={naira(s.lifetime)} sub={`${s.jobs} jobs`} icon={<TrendingUp className="h-5 w-5" />} tone="gold" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        <Card title="Withdraw" icon={<ArrowDownToLine className="h-4 w-4" />}>
          <div className="mb-4 rounded-xl bg-ivory px-4 py-3">
            <p className="text-xs text-muted">Available balance</p>
            <p className="font-display text-2xl font-bold text-navy">{naira(s.available)}</p>
          </div>
          {account ? (
            <div className="mb-4 flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm">
              <Building2 className="h-4 w-4 text-muted" />
              <span>
                <b className="block text-navy">{account.bank_name} {account.account_number_masked}</b>
                <span className="text-xs text-muted">{account.account_name}</span>
              </span>
              <Badge tone="green">Default</Badge>
            </div>
          ) : (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Add a bank account before withdrawing.</p>
          )}
          <form action={requestWithdrawal} className="space-y-3">
            <label className="block">
              <span className="field-label">Amount (₦)</span>
              <input name="amount_ngn" type="number" min={5000} max={s.available} step={1000} className="input" placeholder="0" required disabled={s.available <= 0} />
            </label>
            <SubmitButton className="btn btn-primary w-full" disabled={s.available <= 0}>
              Withdraw to bank
            </SubmitButton>
            <p className="text-xs text-muted">Minimum ₦5,000. Transfers usually land within 1 working day.</p>
          </form>
        </Card>

        <Card title="Earnings" bodyClassName="p-0">
          {earnings.length ? (
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Date</th><th>Job</th><th>Project</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {earnings.map((e) => (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap">{fmtDate(e.earned_on)}</td>
                      <td>{e.service}</td>
                      <td className="text-muted">{e.project_title}</td>
                      <td className="text-right font-semibold">{naira(e.amount_ngn)}</td>
                      <td>
                        <Badge tone={e.status === 'available' ? 'green' : e.status === 'pending' ? 'orange' : 'blue'}>
                          {e.status === 'available' ? 'Available' : e.status === 'pending' ? 'Clearing' : 'Paid out'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-5"><Empty title="No earnings yet">When you complete a job for a Plumbline client, your fee appears here.</Empty></div>
          )}
        </Card>
      </div>

      <Card title="Withdrawals" bodyClassName="p-0">
        {withdrawals.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Requested</th><th>To</th><th>Reference</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td className="whitespace-nowrap">{fmtDate(w.requested_at)}</td>
                    <td>{w.destination}</td>
                    <td className="font-mono text-xs text-muted">{w.reference}</td>
                    <td className="text-right font-semibold">{naira(w.amount_ngn)}</td>
                    <td><Badge tone={w.status === 'paid' ? 'green' : w.status === 'processing' ? 'orange' : 'red'}>{titleCase(w.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">No withdrawals yet.</p>
        )}
      </Card>
    </div>
  );
}
