import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Card, PageHeader, StatCard } from '@/components/ui/primitives';
import { SourceBars } from '@/components/charts/charts';
import { PrintButton } from '@/components/admin/print-button';
import { getContent } from '@/lib/content';
import { naira, titleCase } from '@/lib/format';

export const metadata = { title: 'Monthly summary' };

export default async function SummaryPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { supabase } = await requirePermission('finance');
  const { m } = await searchParams;
  const current = new Date().toISOString().slice(0, 7);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? '') ? m! : current;
  const [y, mo] = month.split('-').map(Number);
  const shift = (n: number) => new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
  const prev = shift(-1);
  const within = (d: string | null | undefined, k = month) => Boolean(d && d.slice(0, 7) === k);

  const [services, { data: inv }, { data: refunds }, { data: wd }, { data: projects }, { data: visits }, { data: reports }, { data: defects }, { data: leads }, { data: complaints }] = await Promise.all([
    getContent('services'),
    supabase.from('invoices').select('amount_ngn, status, issued_on, paid_on, due_on, project:projects(service)'),
    supabase.from('refunds').select('amount_ngn, status, completed_at'),
    supabase.from('professional_withdrawals').select('amount_ngn, status, settled_at'),
    supabase.from('projects').select('id, status, created_at'),
    supabase.from('inspection_visits').select('id, status, scheduled_for'),
    supabase.from('inspection_reports').select('id, released_at'),
    supabase.from('defects').select('id, status, severity, created_at, resolved_at'),
    supabase.from('leads').select('status, source, created_at'),
    supabase.from('complaints').select('created_at, resolved_at'),
  ]);
  type Inv = { amount_ngn: number; status: string; issued_on: string; paid_on: string | null; project: { service: string } | null };
  const invoices = (inv ?? []) as unknown as Inv[];
  const sum = (rows: { amount_ngn: number }[]) => rows.reduce((s, r) => s + Number(r.amount_ngn), 0);
  const collected = (k: string) => sum(invoices.filter((i) => i.status === 'paid' && within(i.paid_on, k)));
  const now = collected(month), before = collected(prev);
  const refunded = sum((refunds ?? []).filter((r) => r.status === 'completed' && within(r.completed_at)));
  const paidOut = sum((wd ?? []).filter((r) => r.status === 'paid' && within(r.settled_at)));
  const monthLeads = (leads ?? []).filter((l) => within(l.created_at));
  const sources = [...new Set(monthLeads.map((l) => l.source ?? 'website'))].map((s) => ({ source: titleCase(s), leads: monthLeads.filter((l) => (l.source ?? 'website') === s).length, won: monthLeads.filter((l) => (l.source ?? 'website') === s && l.status === 'won').length })).sort((a, b) => b.leads - a.leads);
  const byService = services.map((s) => ({ name: s.name, total: sum(invoices.filter((i) => i.status === 'paid' && within(i.paid_on) && i.project?.service === s.key)) }));
  const top = Math.max(1, ...byService.map((b) => b.total));
  const label = new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const lines: [string, string | number][] = [
    ['New projects', (projects ?? []).filter((p) => within(p.created_at)).length],
    ['Visits planned', (visits ?? []).filter((v) => v.status !== 'cancelled' && within(v.scheduled_for)).length],
    ['Reports released', (reports ?? []).filter((r) => within(r.released_at)).length],
    ['Defects found', (defects ?? []).filter((d) => within(d.created_at)).length],
    ['Defects fixed', (defects ?? []).filter((d) => d.status !== 'open' && within(d.resolved_at)).length],
    ['New leads', monthLeads.length],
    ['Complaints received', (complaints ?? []).filter((c) => within(c.created_at)).length],
    ['Complaints settled', (complaints ?? []).filter((c) => within(c.resolved_at)).length],
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={`Business summary: ${label}`} subtitle="Plumbline’s fees and work for one month." actions={
        <div className="no-print flex flex-wrap gap-2"><Link href={`?m=${prev}`} className="btn btn-outline">Previous month</Link>{month < current && <Link href={`?m=${shift(1)}`} className="btn btn-outline">Next month</Link>}<PrintButton /></div>
      } />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Fees collected" value={naira(now)} sub={before ? `${now >= before ? 'Up' : 'Down'} ${Math.abs(Math.round(((now - before) / before) * 100))}% on the month before` : 'Nothing the month before'} tone="green" />
        <StatCard label="Invoiced" value={naira(sum(invoices.filter((i) => !['draft', 'cancelled'].includes(i.status) && within(i.issued_on))))} tone="blue" />
        <StatCard label="Paid to professionals" value={naira(paidOut)} tone="orange" />
        <StatCard label="Left after payouts and refunds" value={naira(now - paidOut - refunded)} sub={refunded ? `${naira(refunded)} refunded` : 'No refunds'} tone="navy" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Work done"><dl className="divide-y divide-line text-sm">{lines.map(([k, v]) => <div key={k} className="flex justify-between py-2 first:pt-0 last:pb-0"><dt>{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl></Card>
        <Card title="Fees by service">
          <ul className="space-y-3">{byService.map((b) => <li key={b.name}><p className="mb-1 flex justify-between text-sm"><span>{b.name}</span><b>{naira(b.total)}</b></p><div className="h-2.5 rounded-full bg-ivory"><div className="h-2.5 rounded-full bg-gold" style={{ width: `${(b.total / top) * 100}%` }} /></div></li>)}</ul>
        </Card>
        <Card title="Where this month’s leads came from" className="lg:col-span-2">{sources.length ? <SourceBars data={sources} /> : <p className="text-sm text-muted">No new leads this month.</p>}</Card>
      </div>
    </div>
  );
}
