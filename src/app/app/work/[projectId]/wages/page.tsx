import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Wallet, Banknote, HandCoins, Users, Plus, TrendingUp } from 'lucide-react';
import { getProfessional } from '@/lib/professional';
import { Badge, Card, StatCard, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { PayWorkerForm, type SiteWorker } from '@/components/portal/pay-worker-form';
import { naira, fmtDate, titleCase } from '@/lib/format';
import { addWorker, requestFloatTopUp } from '../../actions';

export const metadata = { title: 'Site payments' };

interface Payment { id: string; worker_name: string | null; trade: string | null; days: number | null; amount_ngn: number; method: string; status: string; paid_by_name: string | null; paid_at: string; note: string | null }

export default async function SiteWagesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { supabase } = await getProfessional();

  // Only a professional assigned to this project (site lead) may pay workers.
  const { data: mine } = await supabase.rpc('my_team_projects');
  const p = ((mine ?? []) as { project_id: string; title: string; role: string; address: string | null; city: string | null; customer_name: string | null }[]).find((x) => x.project_id === projectId);
  if (!p) notFound();
  // Only the site-present roles pay workers from the float.
  if (p.role !== 'engineer' && p.role !== 'inspector') notFound();

  const [{ data: floatRow }, { data: workerData }, { data: payData }] = await Promise.all([
    supabase.from('site_floats').select('*').eq('project_id', projectId).maybeSingle(),
    supabase.from('site_workers').select('*').eq('project_id', projectId).eq('active', true),
    supabase.from('worker_payments').select('*').eq('project_id', projectId).order('paid_at', { ascending: false }),
  ]);
  const float = floatRow as null | { funded_ngn: number; funded_by: string | null; last_funded_at: string | null; note: string | null };
  const workers = (workerData ?? []) as SiteWorker[];
  const payments = (payData ?? []) as Payment[];

  const funded = float?.funded_ngn ?? 0;
  const spent = payments.filter((p) => p.status === 'paid').reduce((t, p) => t + Number(p.amount_ngn), 0);
  const available = Math.max(0, funded - spent);
  const paidThisWeek = payments.filter((p) => p.status === 'paid' && new Date(p.paid_at) > new Date(Date.now() - 7 * 86_400_000)).reduce((t, p) => t + Number(p.amount_ngn), 0);

  return (
    <div className="space-y-6">
      <Link href={`/app/work/${projectId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-gold-600"><ArrowLeft className="h-4 w-4" /> Back to project</Link>
      <div>
        <h1 className="text-2xl font-bold text-navy">Site payments</h1>
        <p className="mt-1 text-sm text-muted">{p.title} · pay the day’s workers from the labour float the owner has released. Every payment is logged and visible to the owner.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Float available" value={naira(available)} icon={<Wallet className="h-5 w-5" />} tone="green" bar={funded ? (available / funded) * 100 : 0} />
        <StatCard label="Released by owner" value={naira(funded)} sub={float?.last_funded_at ? `Last ${fmtDate(float.last_funded_at)}` : undefined} icon={<Banknote className="h-5 w-5" />} tone="navy" />
        <StatCard label="Paid to workers" value={naira(spent)} sub={`${payments.filter((p) => p.status === 'paid').length} payments`} icon={<HandCoins className="h-5 w-5" />} tone="gold" />
        <StatCard label="Paid this week" value={naira(paidThisWeek)} icon={<TrendingUp className="h-5 w-5" />} tone="orange" />
      </div>

      {available === 0 && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">The float is empty. Request a top-up from the owner before paying more workers.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        <div className="space-y-6">
          <Card title="Pay a worker" icon={<HandCoins className="h-4 w-4" />}>
            <div className="mb-4 rounded-xl bg-ivory px-4 py-3">
              <p className="text-xs text-muted">Float balance</p>
              <p className="font-display text-2xl font-bold text-navy">{naira(available)}</p>
            </div>
            <PayWorkerForm projectId={projectId} workers={workers} available={available} />
          </Card>

          <Card title="Request top-up">
            <form action={requestFloatTopUp} className="space-y-3">
              <input type="hidden" name="project_id" value={projectId} />
              <p className="text-sm text-muted">Ask the owner to release more money to the site float.</p>
              <label className="block"><span className="field-label">Amount (₦)</span><input name="amount_ngn" type="number" min={0} step={10000} className="input" placeholder="500000" required /></label>
              <SubmitButton className="btn btn-outline w-full">Request from owner</SubmitButton>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Workers on site" icon={<Users className="h-4 w-4" />}>
            {workers.length ? (
              <ul className="divide-y divide-line text-sm">
                {workers.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                    <span><b className="text-navy">{w.name}</b><span className="block text-xs text-muted">{w.trade}</span></span>
                    {w.daily_rate_ngn != null && <span className="text-sm font-semibold text-navy">{naira(w.daily_rate_ngn)}<span className="text-xs font-normal text-muted">/day</span></span>}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="No workers yet">Add the workers on your site so you can pay them quickly.</Empty>
            )}
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-gold-600"><Plus className="inline h-4 w-4" /> Add a worker</summary>
              <form action={addWorker} className="mt-3 space-y-3">
                <input type="hidden" name="project_id" value={projectId} />
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="field-label">Name</span><input name="name" className="input" required /></label>
                  <label className="block"><span className="field-label">Trade</span><input name="trade" className="input" placeholder="Mason" /></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="field-label">Daily rate (₦)</span><input name="daily_rate_ngn" type="number" min={0} step={500} className="input" /></label>
                  <label className="block"><span className="field-label">Phone</span><input name="phone" className="input" /></label>
                </div>
                <SubmitButton className="btn btn-outline btn-sm">Add worker</SubmitButton>
              </form>
            </details>
          </Card>

          <Card title="Payout log" bodyClassName="p-0">
            {payments.length ? (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead><tr><th>Date</th><th>Worker</th><th>Days</th><th className="text-right">Amount</th><th>Method</th><th>By</th></tr></thead>
                  <tbody>
                    {payments.map((pay) => (
                      <tr key={pay.id}>
                        <td className="whitespace-nowrap">{fmtDate(pay.paid_at)}</td>
                        <td><b className="text-navy">{pay.worker_name}</b>{pay.trade ? <span className="block text-xs text-muted">{pay.trade}</span> : null}</td>
                        <td>{pay.days ?? '—'}</td>
                        <td className="text-right font-semibold">{naira(pay.amount_ngn)}</td>
                        <td><Badge tone={pay.method === 'cash' ? 'gold' : 'blue'}>{pay.method === 'cash' ? 'Cash' : 'Transfer'}</Badge></td>
                        <td className="text-xs text-muted">{pay.paid_by_name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-4 text-sm text-muted">No payments yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
