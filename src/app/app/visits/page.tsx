import Link from 'next/link';
import { CalendarCheck, FilePen, Inbox, CheckCircle2, MapPin, ClipboardCheck, Package, ShieldAlert, Camera } from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { Badge, Card, Empty, StatCard } from '@/components/ui/primitives';
import { fmtDate, fmtTime } from '@/lib/format';

interface VisitRow {
  id: string;
  scheduled_for: string;
  status: string;
  project: { id: string; title: string; address: string | null; city: string } | null;
  milestone: { name: string } | null;
}

export default async function VisitsPage() {
  const { supabase, profile } = await requireRole(['inspector', 'ops', 'admin']);
  const firstName = (profile.full_name ?? '').split(' ')[0] || 'there';

  const { data } = await supabase
    .from('inspection_visits')
    .select('id, scheduled_for, status, project:projects(id, title, address, city), milestone:milestones(name)')
    .eq('inspector_id', profile.id)
    .order('scheduled_for');
  const visits = (data ?? []) as unknown as VisitRow[];

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday.getTime() + 86_400_000);
  const weekEnd = new Date(startOfToday.getTime() + 7 * 86_400_000);
  const t = (v: VisitRow) => new Date(v.scheduled_for).getTime();

  const open = visits.filter((v) => v.status === 'scheduled' || v.status === 'in_progress');
  const today = open.filter((v) => t(v) >= startOfToday.getTime() && t(v) < endOfToday.getTime());
  const week = open.filter((v) => t(v) >= startOfToday.getTime() && t(v) < weekEnd.getTime());
  const drafts = visits.filter((v) => v.status === 'in_progress');
  const awaiting = visits.filter((v) => v.status === 'submitted');
  const released = visits.filter((v) => v.status === 'released');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Welcome back, {firstName}</h1>
        <p className="mt-1 text-sm text-muted">Here’s your inspection schedule.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Visits today" value={today.length} sub={`${week.length} this week`} icon={<CalendarCheck className="h-4 w-4" />} tone="blue" bar={week.length ? (today.length / week.length) * 100 : 0} />
        <StatCard label="Reports in progress" value={drafts.length} sub="Started, not submitted" icon={<FilePen className="h-4 w-4" />} tone="orange" />
        <StatCard label="Awaiting review" value={awaiting.length} sub="Submitted to operations" icon={<Inbox className="h-4 w-4" />} tone="gold" />
        <StatCard label="Released" value={released.length} sub="Delivered to owners" icon={<CheckCircle2 className="h-4 w-4" />} tone="green" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Upcoming visits" icon={<ClipboardCheck className="h-4 w-4" />} bodyClassName="p-0">
          {open.length ? (
            <ul className="divide-y divide-line">
              {open.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="w-16 shrink-0 rounded-lg bg-ivory py-2 text-center">
                    <p className="text-xs font-semibold uppercase text-muted">
                      {new Date(v.scheduled_for).toLocaleDateString('en-GB', { month: 'short', timeZone: 'Africa/Lagos' })}
                    </p>
                    <p className="font-display text-xl font-bold text-navy">
                      {new Date(v.scheduled_for).toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos' })}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">{v.milestone?.name ?? 'General inspection'}</p>
                    <p className="text-sm">{v.project?.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                      <MapPin className="h-3 w-3" /> {[v.project?.address, v.project?.city].filter(Boolean).join(', ')} · {fmtTime(v.scheduled_for)}
                    </p>
                  </div>
                  <Badge status={v.status} />
                  <Link href={`/app/visits/${v.id}`} className="btn btn-primary btn-sm">
                    {v.status === 'in_progress' ? 'Continue' : 'Start visit'}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5"><Empty title="No upcoming visits">Operations will assign your next inspection.</Empty></div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="On site, remember">
            <ul className="space-y-3 text-sm">
              <li className="flex gap-3"><Camera className="h-4 w-4 shrink-0 text-gold-600" /> Take photos inside the app, with location on. Gallery photos aren’t accepted as evidence.</li>
              <li className="flex gap-3"><Package className="h-4 w-4 shrink-0 text-gold-600" /> Count materials and compare them with invoices.</li>
              <li className="flex gap-3"><ShieldAlert className="h-4 w-4 shrink-0 text-gold-600" /> Log any safety hazard you see.</li>
              <li className="flex gap-3"><CheckCircle2 className="h-4 w-4 shrink-0 text-gold-600" /> Don’t give instructions to the builders or accept anything from the contractor.</li>
            </ul>
          </Card>
          <Card title="Recently submitted">
            {[...awaiting, ...released].slice(-5).reverse().length ? (
              <ul className="space-y-2 text-sm">
                {[...awaiting, ...released].slice(-5).reverse().map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{v.milestone?.name ?? 'Inspection'} · {v.project?.title}</span>
                    <span className="whitespace-nowrap text-xs text-muted">{fmtDate(v.scheduled_for)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nothing yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
