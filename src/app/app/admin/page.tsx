import Link from 'next/link';
import {
  Wallet,
  FolderKanban,
  CalendarCheck,
  TrendingUp,
  Inbox,
  CheckSquare,
  AlertTriangle,
  ShieldAlert,
  PlusCircle,
  Receipt,
  Wrench,
  BadgeCheck,
  Activity,
  Sparkles,
} from 'lucide-react';
import { requireStaff } from '@/lib/auth';
import { Badge, Card, StatCard } from '@/components/ui/primitives';
import { RevenueChart, WeeklyBars } from '@/components/charts/charts';
import { fmtDate, fmtTime, naira, timeAgo } from '@/lib/format';
import { getContent } from '@/lib/content';
import { can } from '@/lib/permissions';
import { needsAction } from '@/lib/admin/attention';
import { ActionList } from '@/components/admin/action-list';
import { preferredSlot } from '@/lib/consultations';

interface Inv {
  id: string;
  number: string;
  description: string;
  amount_ngn: number;
  status: string;
  issued_on: string;
  paid_on: string | null;
  project: { id: string; title: string; service: string } | null;
}

const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

function pctChange(now: number, before: number) {
  if (!before) return now ? 100 : 0;
  return Math.round(((now - before) / before) * 100);
}

export default async function AdminOverview() {
  const { supabase, profile } = await requireStaff();

  const services = await getContent('services');
  const todo = await needsAction();
  const money = can(profile, 'finance');
  const sales = can(profile, 'clients');

  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const nextMonday = new Date(monday.getTime() + 7 * 86_400_000);

  const [invoices, projects, weekVisits, upcoming, leads, awaiting, approvals, defects, safety, activity] = await Promise.all([
    supabase.from('invoices').select('id, number, description, amount_ngn, status, issued_on, paid_on, project:projects(id, title, service)').order('issued_on', { ascending: false }),
    supabase.from('projects').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('inspection_visits').select('scheduled_for, status').gte('scheduled_for', monday.toISOString()).lt('scheduled_for', nextMonday.toISOString()).neq('status', 'cancelled'),
    supabase
      .from('inspection_visits')
      .select('id, scheduled_for, project:projects(id, title), milestone:milestones(name), inspector:profiles!inspection_visits_inspector_id_fkey(full_name)')
      .in('status', ['scheduled', 'in_progress'])
      .gte('scheduled_for', new Date(now.getTime() - 86_400_000).toISOString())
      .order('scheduled_for')
      .limit(6),
    supabase.from('leads').select('*').order('created_at', { ascending: false }),
    supabase.from('inspection_reports').select('id', { count: 'exact', head: true }).eq('status', 'submitted').is('released_at', null),
    supabase.from('approvals').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('defects').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('safety_observations').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('activity').select('id, message, created_at, project:projects(id, title)').order('created_at', { ascending: false }).limit(8),
  ]);

  // ---------- revenue analytics (Plumbline fees)
  const inv = (invoices.data ?? []) as unknown as Inv[];
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    return { key: monthKey(d), month: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), invoiced: 0, paid: 0 };
  });
  const byKey = new Map(months.map((m) => [m.key, m]));
  for (const i of inv) {
    if (i.status === 'cancelled' || i.status === 'draft') continue;
    const issued = byKey.get(monthKey(new Date(i.issued_on)));
    if (issued) issued.invoiced += Number(i.amount_ngn);
    if (i.status === 'paid' && i.paid_on) {
      const paid = byKey.get(monthKey(new Date(i.paid_on)));
      if (paid) paid.paid += Number(i.amount_ngn);
    }
  }
  const thisMonth = months[11];
  const lastMonth = months[10];
  const collectedChange = pctChange(thisMonth.paid, lastMonth.paid);
  const yearPaid = months.reduce((s, m) => s + m.paid, 0);
  const yearInvoiced = months.reduce((s, m) => s + m.invoiced, 0);
  const outstanding = inv.filter((i) => i.status === 'sent' || i.status === 'overdue').reduce((s, i) => s + Number(i.amount_ngn), 0);

  // ---------- sales pipeline
  const L = (leads.data ?? []) as { id: string; full_name: string; phone: string | null; email: string | null; preferred_date?: string | null; preferred_time?: string | null; status: string; estimated_value_ngn: number | null; created_at: string }[];
  const booked = L.filter((l) => l.status === 'new');
  const openLeads = L.filter((l) => ['new', 'contacted', 'qualified'].includes(l.status));
  const pipelineValue = openLeads.reduce((s, l) => s + Number(l.estimated_value_ngn ?? 0), 0);
  const closed = L.filter((l) => l.status === 'won' || l.status === 'lost');
  const winRate = closed.length ? Math.round((L.filter((l) => l.status === 'won').length / closed.length) * 100) : 0;
  const newThisMonth = L.filter((l) => monthKey(new Date(l.created_at)) === thisMonth.key).length;
  // Funnel: each stage counts every lead that reached it or went further.
  const rank: Record<string, number> = { new: 0, contacted: 1, qualified: 2, won: 3 };
  const reached = (r: number) => L.filter((l) => l.status !== 'lost' && (rank[l.status] ?? 0) >= r).length;
  const funnel = [
    { label: 'Enquiries', count: L.length },
    { label: 'Contacted', count: reached(1) + L.filter((l) => l.status === 'lost').length },
    { label: 'Qualified', count: reached(2) },
    { label: 'Won', count: reached(3) },
  ];
  const funnelTop = Math.max(1, funnel[0].count);

  // Fees collected in the last 12 months, by service.
  const startKey = months[0].key;
  const byService = services.map((sv) => ({
    name: sv.name,
    total: inv
      .filter((i) => i.status === 'paid' && i.paid_on && monthKey(new Date(i.paid_on)) >= startKey && i.project?.service === sv.key)
      .reduce((sum, i) => sum + Number(i.amount_ngn), 0),
  }));
  const serviceTop = Math.max(1, ...byService.map((b) => b.total));

  // ---------- inspection pulse
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({ day, count: 0 }));
  for (const v of weekVisits.data ?? []) {
    const d = new Date(v.scheduled_for);
    days[(d.getUTCDay() + 6) % 7].count += 1;
  }
  const weekTotal = days.reduce((s, d) => s + d.count, 0);

  const firstName = (profile.full_name ?? '').split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Welcome back, {firstName}</h1>
          <p className="mt-1 text-sm text-muted">Dashboard overview · {fmtDate(now.toISOString())}</p>
        </div>
        <div className="flex gap-2">
          {sales && <Link href="/app/admin/leads" className="btn btn-outline">Pipeline</Link>}
          {can(profile, 'projects') && <Link href="/app/admin/projects/new" className="btn btn-primary"><PlusCircle className="h-4 w-4" /> New project</Link>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {money && <StatCard
          label="Fees collected this month"
          value={naira(thisMonth.paid, true)}
          sub={`${collectedChange >= 0 ? '▲' : '▼'} ${Math.abs(collectedChange)}% vs last month`}
          icon={<Wallet className="h-4 w-4" />}
          tone="green"
          href="/app/admin/invoices"
        />}
        <StatCard label="Active projects" value={projects.count ?? 0} sub="Being inspected or managed" icon={<FolderKanban className="h-4 w-4" />} tone="navy" href="/app/admin/projects" />
        <StatCard label="Inspections this week" value={weekTotal} sub={`${upcoming.data?.length ?? 0} booked from today`} icon={<CalendarCheck className="h-4 w-4" />} tone="blue" href="/app/admin/schedule" />
        <StatCard label="Open defects" value={defects.count ?? 0} sub="Across all projects" icon={<AlertTriangle className="h-4 w-4" />} tone="red" href="/app/admin/defects" />
        {sales && !money && <StatCard
          label="Open pipeline"
          value={naira(pipelineValue, true)}
          sub={`${openLeads.length} open leads · ${winRate}% win rate · ${newThisMonth} new this month`}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="gold"
          href="/app/admin/leads"
        />}
      </div>

      <Card
        title={`Needs action: ${todo.length}`} icon={<Inbox className="h-4 w-4" />} bodyClassName="p-0"
        action={todo.length > 8 ? <Link href="/app/admin/inbox" className="text-sm font-semibold text-gold-600">See all</Link> : undefined}
      >
        <ActionList items={todo.slice(0, 8)} />
      </Card>

      {sales && (
        <Card title={`Consultations booked on the website: ${booked.length} new`} icon={<CalendarCheck className="h-4 w-4" />} bodyClassName="p-0" action={<Link href="/app/admin/leads" className="text-sm font-semibold text-gold-600">See all</Link>}>
          {booked.length ? (
            <ul className="divide-y divide-line">
              {booked.slice(0, 5).map((l) => (
                <li key={l.id}>
                  <Link href={`/app/admin/leads#${l.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-ivory">
                    <span className="min-w-0"><b className="text-navy">{l.full_name}</b><span className="block text-xs text-muted">{[l.phone, l.email].filter(Boolean).join(' · ')}</span></span>
                    <span className="text-right text-xs"><b>{preferredSlot(l) ? `Wants ${preferredSlot(l)}` : 'Any time suits'}</b><span className="block text-muted">Booked {timeAgo(l.created_at)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-5 text-sm text-muted">No new bookings.</p>}
        </Card>
      )}

      <div className={`grid gap-6 ${money ? 'xl:grid-cols-[2fr_1fr]' : ''}`}>
        {money && <Card title="Revenue analytics" bodyClassName="p-5" action={<span className="text-xs text-muted">Last 12 months</span>}>
          <div className="mb-4 flex flex-wrap gap-8">
            <div>
              <p className="text-xs text-muted">Invoiced</p>
              <p className="font-display text-2xl font-bold text-navy">{naira(yearInvoiced, true)}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Collected</p>
              <p className="font-display text-2xl font-bold text-navy">{naira(yearPaid, true)}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Outstanding now</p>
              <p className="font-display text-2xl font-bold text-orange-600">{naira(outstanding, true)}</p>
            </div>
          </div>
          <RevenueChart data={months.map(({ month, invoiced, paid }) => ({ month, invoiced, paid }))} />
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <Sparkles className="h-3.5 w-3.5 text-gold-600" />
            {collectedChange >= 0
              ? `Collections are up ${collectedChange}% on last month.`
              : `Collections are down ${Math.abs(collectedChange)}% on last month — check outstanding invoices.`}
          </p>
        </Card>}

        <div className="space-y-6">
          <Card title="Weekly inspection pulse" action={<span className="text-xs text-muted">This week</span>}>
            <WeeklyBars data={days} />
          </Card>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Awaiting review" value={awaiting.count ?? 0} icon={<Inbox className="h-4 w-4" />} tone="orange" href="/app/admin/review" />
            <StatCard label="Pending approvals" value={approvals.count ?? 0} icon={<CheckSquare className="h-4 w-4" />} tone="gold" sub="With owners" />
            <StatCard label="Open safety" value={safety.count ?? 0} icon={<ShieldAlert className="h-4 w-4" />} tone="red" href="/app/admin/safety" />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {sales && <Card title="Sales funnel" icon={<TrendingUp className="h-4 w-4" />} action={<Link href="/app/admin/leads" className="text-sm font-semibold text-gold-600">Leads</Link>}>
          <ul className="space-y-3">
            {funnel.map((f, i) => {
              const prev = i ? funnel[i - 1].count : 0;
              return (
                <li key={f.label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{f.label}</span>
                    <span className="text-muted">
                      <b className="text-ink">{f.count}</b>
                      {i > 0 && prev ? ` · ${Math.round((f.count / prev) * 100)}% of previous` : ''}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-ivory">
                    <div className="h-3 rounded-full bg-navy" style={{ width: `${Math.max(2, (f.count / funnelTop) * 100)}%`, opacity: 1 - i * 0.18 }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted">{winRate}% of closed leads were won. Lost leads count as contacted.</p>
        </Card>}

        {money && <Card title="Fees collected by service" icon={<Wallet className="h-4 w-4" />} action={<span className="text-xs text-muted">Last 12 months</span>}>
          <ul className="space-y-3">
            {byService.map((b) => (
              <li key={b.name}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span className="font-medium">{b.name}</span>
                  <b>{naira(b.total, true)}</b>
                </div>
                <div className="h-3 rounded-full bg-ivory">
                  <div className="h-3 rounded-full bg-gold" style={{ width: `${b.total ? Math.max(2, (b.total / serviceTop) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Paid invoices grouped by each project’s service.</p>
        </Card>}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Quick actions">
          <div className="grid grid-cols-3 gap-3">
            {[
              { href: '/app/admin/schedule', label: 'Plan a visit', icon: CalendarCheck, cls: 'bg-blue-50 text-blue-600', perm: 'schedule' as const },
              { href: '/app/admin/review', label: 'Review reports', icon: Inbox, cls: 'bg-orange-50 text-orange-600', perm: 'review' as const },
              { href: '/app/admin/invoices', label: 'Invoices', icon: Receipt, cls: 'bg-emerald-50 text-emerald-600', perm: 'finance' as const },
              { href: '/app/admin/equipment', label: 'Equipment', icon: Wrench, cls: 'bg-violet-50 text-violet-600', perm: 'projects' as const },
              { href: '/app/admin/partners', label: 'Professionals', icon: BadgeCheck, cls: 'bg-gold-100 text-gold-600', perm: 'professionals' as const },
              { href: '/app/admin/safety', label: 'Safety', icon: ShieldAlert, cls: 'bg-red-50 text-red-600', perm: 'review' as const },
            ].filter((x) => can(profile, x.perm)).map(({ href, label, icon: Icon, cls }) => (
              <Link key={href} href={href} className="flex flex-col items-center gap-2 rounded-xl border border-line p-3 text-center text-xs font-semibold hover:border-gold">
                <span className={`rounded-lg p-2 ${cls}`}><Icon className="h-5 w-5" /></span>
                {label}
              </Link>
            ))}
          </div>
        </Card>

        <Card title="Upcoming inspections" icon={<CalendarCheck className="h-4 w-4" />}>
          {(upcoming.data ?? []).length ? (
            <ul className="space-y-3 text-sm">
              {(upcoming.data as unknown as { id: string; scheduled_for: string; project: { id: string; title: string } | null; milestone: { name: string } | null; inspector: { full_name: string | null } | null }[]).map((v) => (
                <li key={v.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/app/projects/${v.project?.id}`} className="block truncate font-medium hover:text-gold-600">{v.project?.title}</Link>
                    <p className="text-xs text-muted">{v.milestone?.name ?? 'General'} · {v.inspector?.full_name}</p>
                  </div>
                  <span className="whitespace-nowrap text-xs text-muted">{fmtDate(v.scheduled_for)}<br />{fmtTime(v.scheduled_for)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nothing scheduled.</p>
          )}
        </Card>

        <Card title="Recent activity" icon={<Activity className="h-4 w-4" />}>
          <ul className="space-y-3 text-sm">
            {(activity.data as unknown as { id: number; message: string; created_at: string; project: { id: string; title: string } | null }[] | null)?.map((a) => (
              <li key={a.id}>
                <p>{a.message}</p>
                <p className="text-xs text-muted">{a.project?.title} · {timeAgo(a.created_at)}</p>
              </li>
            )) ?? <li className="text-muted">Nothing yet.</li>}
          </ul>
        </Card>
      </div>

      {money && <Card title="Recent invoices" bodyClassName="p-0" action={<Link href="/app/admin/invoices" className="text-sm font-semibold text-gold-600">View all</Link>}>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Invoice</th><th>Project</th><th>Description</th><th>Issued</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {inv.slice(0, 6).map((i) => (
                <tr key={i.id}>
                  <td className="font-mono text-xs">{i.number}</td>
                  <td><Link href={`/app/projects/${i.project?.id}/invoices`} className="hover:text-gold-600">{i.project?.title}</Link></td>
                  <td className="max-w-xs truncate">{i.description}</td>
                  <td className="whitespace-nowrap">{fmtDate(i.issued_on)}</td>
                  <td><Badge status={i.status} /></td>
                  <td className="text-right font-semibold">{naira(i.amount_ngn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>}
    </div>
  );
}
