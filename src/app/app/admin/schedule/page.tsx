import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Field, PageHeader, Progress } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime, fmtTime } from '@/lib/format';
import { changeVisit, planVisit } from '../manage-actions';

export const metadata = { title: 'Schedule' };

interface Visit {
  id: string; project_id: string; inspector_id: string; scheduled_for: string; status: string;
  project: { code: string; title: string } | null; milestone: { name: string } | null; inspector: { full_name: string | null } | null;
}
const LAGOS = 3_600_000; // UTC+1, no daylight saving
const lagosDay = (iso: string) => new Date(new Date(iso).getTime() + LAGOS).toISOString().slice(0, 10);
const localInput = (iso: string) => new Date(new Date(iso).getTime() + LAGOS).toISOString().slice(0, 16);
const DOT: Record<string, string> = { scheduled: 'border-blue-400', in_progress: 'border-orange-400', submitted: 'border-amber-400', released: 'border-emerald-500' };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { supabase } = await requirePermission('schedule');
  const { m } = await searchParams;
  const today = lagosDay(new Date().toISOString());
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? '') ? m! : today.slice(0, 7);
  const first = new Date(`${month}-01T00:00:00Z`);
  const shift = (n: number) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1)).toISOString().slice(0, 7);
  const start = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 86_400_000);
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10));
  if (days[35].slice(0, 7) !== month) days.length = 35;
  const soon = new Date(Date.now() + 30 * 86_400_000).toISOString();

  const select = 'id, project_id, inspector_id, scheduled_for, status, project:projects(code, title), milestone:milestones(name), inspector:profiles!inspection_visits_inspector_id_fkey(full_name)';
  const [{ data: monthData }, { data: openData }, { data: people }, { data: projects }, { data: partners }] = await Promise.all([
    supabase.from('inspection_visits').select(select).neq('status', 'cancelled').gte('scheduled_for', new Date(start.getTime() - LAGOS).toISOString()).lt('scheduled_for', new Date(start.getTime() + days.length * 86_400_000 - LAGOS).toISOString()).order('scheduled_for'),
    supabase.from('inspection_visits').select(select).in('status', ['scheduled', 'in_progress']).order('scheduled_for'),
    supabase.from('profiles').select('id, full_name, suspended_at').eq('role', 'inspector').order('full_name'),
    supabase.from('projects').select('id, code, title').eq('status', 'active').order('code'),
    supabase.from('partners').select('profile_id, status, suspended_at').eq('partner_type', 'inspector'),
  ]);
  const visits = (monthData ?? []) as unknown as Visit[];
  const open = (openData ?? []) as unknown as Visit[];
  const byDay = new Map<string, Visit[]>();
  for (const v of visits) byDay.set(lagosDay(v.scheduled_for), [...(byDay.get(lagosDay(v.scheduled_for)) ?? []), v]);
  const record = new Map((partners ?? []).map((p) => [p.profile_id, p]));
  const inspectors = ((people ?? []) as { id: string; full_name: string | null; suspended_at: string | null }[]).filter((p) => {
    const r = record.get(p.id);
    return !p.suspended_at && (!r || (r.status === 'verified' && !r.suspended_at));
  });
  const load = inspectors.map((p) => ({ ...p, next30: open.filter((v) => v.inspector_id === p.id && v.scheduled_for <= soon).length, late: open.filter((v) => v.inspector_id === p.id && v.scheduled_for < new Date(Date.now() - 86_400_000).toISOString()).length }));
  const busiest = Math.max(1, ...load.map((l) => l.next30));
  const options = inspectors.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>);

  return (
    <div className="space-y-6">
      <PageHeader title="Schedule" subtitle="Inspection visits in Lagos time." actions={
        <div className="flex items-center gap-2">
          <Link href={`?m=${shift(-1)}`} className="btn btn-outline btn-sm" aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Link>
          <b className="min-w-[9rem] text-center text-navy">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b>
          <Link href={`?m=${shift(1)}`} className="btn btn-outline btn-sm" aria-label="Next month"><ChevronRight className="h-4 w-4" /></Link>
        </div>
      } />

      <Card bodyClassName="overflow-x-auto p-0">
        <div className="grid min-w-[44rem] grid-cols-7">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="border-b border-line px-2 py-2 text-xs font-semibold text-muted">{d}</div>)}
          {days.map((d) => (
            <div key={d} className={`min-h-[6rem] border-b border-r border-line p-1.5 [&:nth-child(7n)]:border-r-0 ${d.slice(0, 7) === month ? '' : 'bg-ivory/60'}`}>
              <span className={`inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full px-1 text-xs ${d === today ? 'bg-navy font-bold text-white' : d.slice(0, 7) === month ? 'text-ink' : 'text-muted'}`}>{Number(d.slice(8))}</span>
              {(byDay.get(d) ?? []).map((v) => (
                <Link key={v.id} href={`/app/projects/${v.project_id}/inspections`} title={`${v.project?.title}, ${v.inspector?.full_name}`} className={`mt-1 block truncate rounded border-l-[3px] bg-ivory px-1.5 py-1 text-[0.7rem] leading-tight hover:bg-gold-100 ${DOT[v.status] ?? 'border-slate-400'}`}>
                  <b>{fmtTime(v.scheduled_for)}</b> {v.project?.code}<span className="block truncate text-muted">{v.inspector?.full_name}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Plan a visit">
          <form action={planVisit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Project"><select name="project_id" className="input" required defaultValue=""><option value="" disabled>Choose</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.code}: {p.title}</option>)}</select></Field></div>
            <Field label="Inspector"><select name="inspector_id" className="input" required defaultValue=""><option value="" disabled>Choose</option>{options}</select></Field>
            <Field label="Date and time"><input name="scheduled_for" type="datetime-local" className="input" required /></Field>
            <p className="text-xs text-muted sm:col-span-2">We refuse a visit that overlaps another one, or an inspector with a recorded link to the contractor. To tie a visit to a stage, plan it from the project’s Inspections tab.</p>
            <div><SubmitButton>Plan visit</SubmitButton></div>
          </form>
        </Card>
        <Card title="Workload, next 30 days">
          <ul className="space-y-3">
            {load.map((l) => (
              <li key={l.id}>
                <p className="mb-1 flex justify-between text-sm"><span className="font-medium">{l.full_name}</span><span className="text-muted">{l.next30} visit{l.next30 === 1 ? '' : 's'}{l.late > 0 && <b className="text-red-600">, {l.late} late</b>}</span></p>
                <Progress value={(l.next30 / busiest) * 100} color={l.late ? 'bg-red-500' : 'bg-navy'} />
              </li>
            ))}
            {!load.length && <li className="text-sm text-muted">No verified inspectors yet.</li>}
          </ul>
        </Card>
      </div>

      <Card title="Open visits" bodyClassName="p-0">
        {open.length ? (
          <ul className="divide-y divide-line">
            {open.map((v) => {
              const late = new Date(v.scheduled_for).getTime() < Date.now() - 86_400_000;
              return (
                <li key={v.id} className="grid items-center gap-3 px-5 py-4 xl:grid-cols-[1fr_auto]">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">{v.project?.title}<Badge status={v.status} />{late && <Badge tone="red">Report overdue</Badge>}</p>
                    <p className="text-xs text-muted">{v.project?.code}, {v.milestone?.name ?? 'general visit'} · {v.inspector?.full_name} · {fmtDateTime(v.scheduled_for)}</p>
                  </div>
                  {v.status === 'scheduled' && (
                    <form action={changeVisit} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="visit_id" value={v.id} />
                      <select name="inspector_id" aria-label="Inspector" defaultValue={v.inspector_id} className="input w-auto py-1.5 text-sm">{options}</select>
                      <input name="scheduled_for" aria-label="Date and time" type="datetime-local" defaultValue={localInput(v.scheduled_for)} className="input w-auto py-1.5 text-sm" />
                      <SubmitButton name="intent" value="save" className="btn btn-outline btn-sm" pendingText="…">Save</SubmitButton>
                      <SubmitButton name="intent" value="cancel" className="btn btn-outline btn-sm" pendingText="…">Cancel visit</SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className="px-5 py-8 text-center text-sm text-muted">No open visits.</p>}
      </Card>
    </div>
  );
}
