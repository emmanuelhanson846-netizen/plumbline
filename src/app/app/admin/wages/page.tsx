import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, Progress, StatCard } from '@/components/ui/primitives';
import { fmtDate, naira } from '@/lib/format';
import { floatSummary, type FloatRow, type WorkerPayment } from '@/lib/wages';

export const metadata = { title: 'Site wages' };

export default async function AdminWagesPage() {
  const { supabase } = await requirePermission('projects', 'finance');
  const [{ data: f }, { data: w }, { data: p }, { data: asks }] = await Promise.all([
    supabase.from('site_floats').select('project_id, funded_ngn, last_funded_at, project:projects(code, title)'),
    supabase.from('site_workers').select('project_id').eq('active', true),
    supabase.from('worker_payments').select('id, project_id, worker_name, trade, days, amount_ngn, method, status, paid_by_name, paid_at, project:projects(code)').order('paid_at', { ascending: false }).limit(5000),
    supabase.from('approvals').select('project_id, amount_ngn').eq('float_topup', true).eq('status', 'pending'),
  ]);
  const floats = (f ?? []) as unknown as (FloatRow & { project: { code: string; title: string } | null })[];
  const payments = (p ?? []) as unknown as (WorkerPayment & { project: { code: string } | null })[];
  const rows = floats.map((x) => ({
    ...x, ...floatSummary(x, payments.filter((y) => y.project_id === x.project_id)),
    workers: (w ?? []).filter((y) => y.project_id === x.project_id).length,
    asked: (asks ?? []).find((y) => y.project_id === x.project_id)?.amount_ngn as number | undefined,
  }));
  const total = (k: 'released' | 'paid' | 'left') => rows.reduce((s, r) => s + r[k], 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Site wages" subtitle="Money owners released for site workers, and who it went to. It’s the owners’ money: Plumbline only keeps the record." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Released by owners" value={naira(total('released'))} tone="navy" />
        <StatCard label="Paid to workers" value={naira(total('paid'))} tone="gold" />
        <StatCard label="Left on site" value={naira(total('left'))} tone="green" />
      </div>
      <Card title="By project" bodyClassName="p-0">
        {rows.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Project</th><th>Workers</th><th className="text-right">Released</th><th className="text-right">Paid</th><th className="min-w-40">Left</th><th>Top-up asked for</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.project_id}>
                <td><Link href={`/app/projects/${r.project_id}/expenses`} className="font-medium text-navy hover:text-gold-600">{r.project?.title}</Link><p className="text-xs text-muted">{r.project?.code}</p></td>
                <td>{r.workers}</td>
                <td className="text-right">{naira(r.released)}</td>
                <td className="text-right">{naira(r.paid)}</td>
                <td><p className={`mb-1 text-xs font-semibold ${r.low ? 'text-red-600' : ''}`}>{naira(r.left)}</p><Progress value={r.released ? Math.max(0, (r.left / r.released) * 100) : 0} color={r.low ? 'bg-red-500' : 'bg-navy'} /></td>
                <td>{r.asked ? <Badge tone="orange">{naira(r.asked)}, with the owner</Badge> : <span className="text-muted">None</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="No owner has released wages yet" /></div>}
      </Card>
      <Card title="Latest payments to workers" bodyClassName="p-0">
        {payments.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Date</th><th>Project</th><th>Worker</th><th>Days</th><th className="text-right">Amount</th><th>How</th><th>Paid by</th></tr></thead>
            <tbody>{payments.slice(0, 50).map((x) => (
              <tr key={x.id}><td className="whitespace-nowrap">{fmtDate(x.paid_at)}</td><td>{x.project?.code}</td><td><b>{x.worker_name}</b><span className="block text-xs text-muted">{x.trade}</span></td><td>{x.days ?? '–'}</td><td className="text-right font-semibold">{naira(x.amount_ngn)}</td><td>{x.method === 'cash' ? 'Cash' : 'Transfer'}</td><td>{x.paid_by_name}</td></tr>
            ))}</tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="No payments yet" /></div>}
      </Card>
    </div>
  );
}
