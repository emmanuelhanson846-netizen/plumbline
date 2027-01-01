import Link from 'next/link';
import { CalendarPlus, SlidersHorizontal, CheckSquare, FileText, Wallet, MessageSquare, AlertTriangle, Users, Radio } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Gantt } from '@/components/project/gantt';
import { Badge, Card } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { LivePhotos } from '@/components/portal/live-photos';
import { SiteMap } from '@/components/portal/site-map';
import { PayButton } from '@/components/portal/pay-button';
import { fmtDate, fmtShortDate, naira, timeAgo, titleCase } from '@/lib/format';
import { liveVisit, mapPoints, projectThreads, sitePhotos } from '@/lib/portal';
import { scheduleVisit, updateMilestone } from './actions';

interface Decision { key: string; icon: React.ReactNode; title: string; meta: string; context?: string | null; amount?: number | null; action: React.ReactNode }

export default async function ProjectOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, project, milestones, profile, user } = await getProject(id);
  const staff = isStaffRole(profile.role);
  const owner = profile.role === 'customer';
  const canMoney = staff || owner;
  const base = `/app/projects/${id}`;
  const nowIso = new Date().toISOString();

  const [live, photos, approvals, drawings, invoices, defects, expenses, team, threads, inspectors, latest] = await Promise.all([
    liveVisit(supabase, id),
    sitePhotos(supabase, id, 24),
    canMoney ? supabase.from('approvals').select('id, title, kind, amount_ngn, requested_by_name, description, status, created_at').eq('project_id', id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.from('drawings').select('id, title, revision, notes, status, created_at, uploader:profiles!drawings_uploaded_by_fkey(full_name)').eq('project_id', id).eq('status', 'shared'),
    canMoney ? supabase.from('invoices').select('id, number, description, amount_ngn, status, due_on').eq('project_id', id).in('status', ['sent', 'overdue']) : Promise.resolve({ data: [] }),
    supabase.from('defects').select('id, title, severity, created_at, report_id').eq('project_id', id).eq('status', 'open').order('created_at', { ascending: false }).limit(4),
    canMoney ? supabase.from('expenses').select('amount_ngn').eq('project_id', id) : Promise.resolve({ data: [] }),
    supabase.from('project_team').select('role, person:profiles!project_team_profile_id_fkey(id, full_name)').eq('project_id', id),
    projectThreads(supabase, id, user.id),
    staff ? supabase.from('profiles').select('id, full_name').eq('role', 'inspector').order('full_name') : Promise.resolve({ data: null }),
    supabase.from('inspection_reports').select('id, rating, released_at, visit:inspection_visits(milestone:milestones(name))').eq('project_id', id).not('released_at', 'is', null).order('released_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  type Ap = { id: string; title: string; kind: string; amount_ngn: number | null; requested_by_name: string | null; status: string; created_at: string };
  const aps = (approvals.data ?? []) as Ap[];
  const pending = aps.filter((a) => a.status === 'pending');
  const approvedTotal = aps.filter((a) => a.status === 'approved').reduce((s, a) => s + Number(a.amount_ngn ?? 0), 0);
  const pendingTotal = pending.reduce((s, a) => s + Number(a.amount_ngn ?? 0), 0);
  const due = (invoices.data ?? []) as { id: string; number: string; description: string; amount_ngn: number; status: string; due_on: string | null }[];
  const feesDue = due.reduce((s, i) => s + Number(i.amount_ngn), 0);
  const spent = ((expenses.data ?? []) as { amount_ngn: number }[]).reduce((s, e) => s + Number(e.amount_ngn), 0);
  const rel = latest.data as unknown as { id: string; rating: string | null; visit: { milestone: { name: string } | null } | null } | null;
  const unread = threads.reduce((s, t) => s + t.unread, 0);
  const people = ((team.data ?? []) as unknown as { role: string; person: { id: string; full_name: string | null } | null }[]).filter((t) => t.person);

  const decisions: Decision[] = owner
    ? [
        ...pending.map((a) => ({
          key: a.id, icon: <CheckSquare className="h-5 w-5" />, title: a.title,
          meta: `${titleCase(a.kind)}${a.requested_by_name ? ` from ${a.requested_by_name}` : ''} · ${timeAgo(a.created_at)}`,
          context: rel ? `Latest released inspection: ${rel.visit?.milestone?.name ?? 'site visit'}${rel.rating ? `, ${titleCase(rel.rating)}` : ''}.` : 'No released inspection yet. Consider waiting for one before you approve.',
          amount: a.amount_ngn,
          action: <Link href={`${base}/approvals`} className="btn btn-primary btn-sm">Review and decide</Link>,
        })),
        ...((drawings.data ?? []) as unknown as { id: string; title: string; revision: number; notes: string | null; created_at: string; uploader: { full_name: string | null } | null }[]).map((d) => ({
          key: d.id, icon: <FileText className="h-5 w-5" />, title: `${d.title}, revision ${d.revision}`,
          meta: `Drawing from ${d.uploader?.full_name ?? 'your architect'} · ${timeAgo(d.created_at)}`, context: d.notes,
          action: <Link href={`${base}/drawings?d=${d.id}`} className="btn btn-primary btn-sm">View drawing</Link>,
        })),
        ...due.map((i) => ({
          key: i.id, icon: <Wallet className="h-5 w-5" />, title: i.description,
          meta: `Plumbline fee · ${i.number}${i.due_on ? ` · due ${fmtDate(i.due_on)}` : ''}${i.status === 'overdue' ? ' · overdue' : ''}`,
          amount: i.amount_ngn, action: <PayButton invoiceId={i.id} label="Pay now" />,
        })),
      ]
    : [];

  return (
    <div className="space-y-6">
      {decisions.length > 0 && (
        <section className="card border-[#E8D5AE] bg-[#FFFBF3]">
          <div className="flex items-center gap-2 border-b border-[#EFE3C8] px-5 py-3.5">
            <h2 className="text-base font-bold text-navy">Needs your decision</h2>
            <span className="rounded-full bg-gold px-2 text-xs font-bold leading-5 text-navy">{decisions.length}</span>
          </div>
          <ul className="divide-y divide-[#EFE3C8] px-5">
            {decisions.map((d) => (
              <li key={d.key} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 py-3.5 sm:grid-cols-[auto_1fr_auto_auto]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-100 text-gold-700" aria-hidden="true">{d.icon}</span>
                <div className="min-w-0">
                  <p className="font-semibold text-navy">{d.title}</p>
                  <p className="text-xs text-muted">{d.meta}</p>
                  {d.context && <p className="mt-0.5 text-sm text-ink/80">{d.context}</p>}
                </div>
                {d.amount != null ? <b className="col-start-2 whitespace-nowrap font-display text-lg text-navy sm:col-start-auto">{naira(d.amount)}</b> : <span className="hidden sm:block" />}
                <div className="col-span-2 sm:col-span-1">{d.action}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card
          title={live ? 'Live from site' : 'Latest site photos'}
          icon={<Radio className="h-4 w-4" />}
          action={<Link href={`${base}/live`} className="text-sm font-semibold text-gold-600">Live site and map</Link>}
        >
          <LivePhotos projectId={id} initial={photos} live={live} max={4} />
        </Card>
        <Card title="Site map">
          {project.latitude != null && project.longitude != null ? (
            <SiteMap lat={project.latitude} lng={project.longitude} points={mapPoints(photos)} height={260} />
          ) : (
            <p className="text-sm text-muted">The site pin hasn’t been set yet. Your project manager adds it before the first inspection.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {canMoney && (
          <Card title="Money" icon={<Wallet className="h-4 w-4" />} action={<Link href={`${base}/expenses`} className="text-sm font-semibold text-gold-600">Expenses</Link>}>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Construction budget</dt><dd className="font-semibold">{naira(project.budget_ngn)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Recorded spend</dt><dd className="font-semibold">{naira(spent)}</dd></div>
              {project.budget_ngn ? <div className="h-2 rounded-full bg-ivory"><div className="h-2 rounded-full bg-orange-500" style={{ width: `${Math.min(100, (spent / project.budget_ngn) * 100)}%` }} /></div> : null}
              <div className="flex justify-between"><dt className="text-muted">Approved for your contractor</dt><dd className="font-semibold">{naira(approvedTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Waiting for your approval</dt><dd className="font-semibold text-orange-700">{naira(pendingTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Plumbline fees due</dt><dd className="font-semibold">{naira(feesDue)}</dd></div>
            </dl>
            {owner && feesDue > 0 && <Link href={`${base}/invoices`} className="btn btn-gold mt-4 w-full">Pay fees online</Link>}
          </Card>
        )}
        <Card title={`Open defects: ${defects.data?.length ?? 0}`} icon={<AlertTriangle className="h-4 w-4" />}>
          {defects.data?.length ? (
            <ul className="divide-y divide-line text-sm">
              {(defects.data as { id: string; title: string; severity: string; created_at: string; report_id: string }[]).map((d) => (
                <li key={d.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
                  <Link href={`${base}/inspections/${d.report_id}`} className="font-medium hover:text-gold-600">{d.title}<span className="block text-xs font-normal text-muted">Found {fmtShortDate(d.created_at)}</span></Link>
                  <Badge status={d.severity} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No open defects.</p>
          )}
        </Card>
        <Card title="Your team" icon={<Users className="h-4 w-4" />} action={<Link href={`${base}/messages`} className="text-sm font-semibold text-gold-600">{unread ? `${unread} unread` : 'Messages'}</Link>}>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">PM</span>
              <span className="flex-1"><b className="block text-navy">{project.pm?.full_name ?? 'Plumbline operations'}</b><span className="text-xs text-muted">Project manager</span></span>
            </li>
            {people.map((p) => (
              <li key={p.person!.id} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">{(p.person!.full_name ?? '?').split(/\s+/).filter((w) => !/^(engr|bldr|barr|arc)\.?$/i.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
                <span className="flex-1"><b className="block text-navy">{p.person!.full_name}</b><span className="text-xs text-muted">{titleCase(p.role)}</span></span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <Link href={`${base}/messages`} className="btn btn-outline btn-sm flex-1"><MessageSquare className="h-4 w-4" /> Message</Link>
            {owner && <Link href="/app/professionals" className="btn btn-gold btn-sm flex-1">Add a professional</Link>}
          </div>
        </Card>
      </div>

      <Card title="Schedule" bodyClassName="p-0">
        <div className="hidden md:block"><Gantt milestones={milestones} /></div>
        <ol className="divide-y divide-line px-5 md:hidden">
          {milestones.map((m, i) => (
            <li key={m.id} className="flex gap-3 py-3 text-sm">
              <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${m.status === 'completed' ? 'bg-emerald-500' : m.status === 'in_progress' ? 'bg-orange-500' : m.status === 'delayed' ? 'bg-red-500' : 'bg-blue-500'}`} />
              <span><b className="block text-navy">{i + 1}. {m.name}</b><span className="text-xs text-muted">{fmtShortDate(m.start_date)} – {fmtShortDate(m.end_date)} · {m.status === 'completed' ? 'Completed' : m.status === 'in_progress' ? `${m.progress}% done` : titleCase(m.status)}</span></span>
            </li>
          ))}
        </ol>
      </Card>

      {staff && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Card title="Schedule an inspection" icon={<CalendarPlus className="h-4 w-4" />}>
            <form action={scheduleVisit} className="space-y-3">
              <input type="hidden" name="returnTo" value={base} />
              <input type="hidden" name="project_id" value={id} />
              <label className="block">
                <span className="field-label">Stage</span>
                <select name="milestone_id" className="input">
                  <option value="">General inspection</option>
                  {milestones.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="field-label">Inspector</span>
                <select name="inspector_id" className="input" required>
                  {(inspectors.data ?? []).map((p: { id: string; full_name: string | null }) => (
                    <option key={p.id} value={p.id}>{p.full_name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="field-label">Date and time (Lagos)</span>
                <input type="datetime-local" name="scheduled_for" className="input" min={nowIso.slice(0, 16)} required />
              </label>
              <SubmitButton>Schedule visit</SubmitButton>
            </form>
          </Card>

          <Card title="Update stages" icon={<SlidersHorizontal className="h-4 w-4" />} bodyClassName="divide-y divide-line">
            {milestones.map((m) => (
              <form key={m.id} action={updateMilestone} className="grid items-end gap-2 px-5 py-3 sm:grid-cols-[1.4fr_1fr_0.6fr_auto]">
                <input type="hidden" name="returnTo" value={base} />
                <input type="hidden" name="milestone_id" value={m.id} />
                <input type="hidden" name="start_date" value={m.start_date ?? ''} />
                <input type="hidden" name="end_date" value={m.end_date ?? ''} />
                <p className="text-sm font-medium">{m.name}</p>
                <select name="status" defaultValue={m.status} className="input">
                  <option value="not_started">Not started</option>
                  <option value="in_progress">In progress</option>
                  <option value="delayed">Delayed</option>
                  <option value="completed">Completed</option>
                </select>
                <input name="progress" type="number" min={0} max={100} defaultValue={m.progress} className="input" aria-label="Progress %" />
                <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Save</SubmitButton>
              </form>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
}
