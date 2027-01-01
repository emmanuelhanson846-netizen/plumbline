import { notFound } from 'next/navigation';
import { Lock, MapPin, ShieldCheck, Clock, AlertTriangle, CheckCircle2, MinusCircle, XCircle, FileSignature } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Badge, Card, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime, shortHash } from '@/lib/format';
import { RATING_LABEL } from '@/lib/status';
import type { ChecklistItem, Defect, Media } from '@/lib/types';
import { addAddendum, rateVisit, releaseReport, sendBackReport, setDefectStatus } from '../../actions';
import { MediaThumb } from '@/components/project/media-thumb';

export default async function ReportPage({ params }: { params: Promise<{ id: string; reportId: string }> }) {
  const { id, reportId } = await params;
  const { supabase, profile, project } = await getProject(id);
  const staff = isStaffRole(profile.role);
  const returnTo = `/app/projects/${id}/inspections/${reportId}`;

  const { data: report } = await supabase
    .from('inspection_reports')
    .select(
      '*, visit:inspection_visits(scheduled_for, conflict_declared_at, inspector_id, milestone:milestones(name), inspector:profiles!inspection_visits_inspector_id_fkey(full_name))',
    )
    .eq('id', reportId)
    .eq('project_id', id)
    .maybeSingle();
  if (!report || report.status !== 'submitted') notFound();

  const [{ data: defects }, { data: media }, { data: addenda }] = await Promise.all([
    supabase.from('defects').select('*').eq('report_id', reportId).order('created_at'),
    supabase.from('media').select('*').eq('report_id', reportId).order('uploaded_at'),
    supabase
      .from('report_addenda')
      .select('id, body, created_at, author:profiles!report_addenda_author_id_fkey(full_name)')
      .eq('report_id', reportId)
      .order('created_at'),
  ]);

  const visit = report.visit as {
    scheduled_for: string;
    conflict_declared_at: string | null;
    inspector_id: string;
    milestone: { name: string } | null;
    inspector: { full_name: string | null } | null;
  };
  const checklist = (report.checklist ?? []) as ChecklistItem[];
  const passed = checklist.filter((c) => c.result === 'pass').length;
  const failed = checklist.filter((c) => c.result === 'fail').length;
  const { data: rating } = report.released_at
    ? await supabase.from('inspector_ratings').select('stars, comment').eq('visit_id', report.visit_id).maybeSingle()
    : { data: null };
  const isOwner = project.customer_id === profile.id;
  const canAddend = staff || visit.inspector_id === profile.id;
  const offSite = ((media ?? []) as Media[]).filter((m) => m.off_site).length;

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">{project.code} · Inspection report</p>
            <h2 className="mt-1 text-2xl font-bold text-navy">{visit.milestone?.name ?? 'Site inspection'}</h2>
            <p className="mt-2 text-sm text-muted">
              Inspector: <span className="font-medium text-ink">{visit.inspector?.full_name ?? '—'}</span> · Visit{' '}
              {fmtDateTime(visit.scheduled_for)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {report.rating && <Badge status={report.rating}>{RATING_LABEL[report.rating]}</Badge>}
            {report.released_at ? (
              <Badge status="released">Released {fmtDateTime(report.released_at)}</Badge>
            ) : (
              <Badge status="submitted">Awaiting review</Badge>
            )}
          </div>
        </div>
        <div className="mt-5 grid gap-3 rounded-xl bg-ivory p-4 text-xs text-ink sm:grid-cols-3">
          <p className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-navy" /> Locked {fmtDateTime(report.submitted_at)}
          </p>
          <p className="flex items-center gap-2 font-mono" title={report.report_hash ?? ''}>
            <FileSignature className="h-4 w-4 text-navy" /> Fingerprint {shortHash(report.report_hash)}
          </p>
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-navy" />
            {visit.conflict_declared_at ? `No-conflict declaration ${fmtDateTime(visit.conflict_declared_at)}` : 'No declaration recorded'}
          </p>
        </div>
        {staff && !report.released_at && (
          <form action={releaseReport} className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="report_id" value={reportId} />
            <p className="flex-1 text-sm text-muted">Check the report is complete and clear, then release it to the owner.</p>
            <SubmitButton className="btn btn-gold" pendingText="Releasing…">Release to owner</SubmitButton>
          </form>
        )}
        {staff && !report.released_at && (
          <form action={sendBackReport} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="report_id" value={reportId} />
            <input type="hidden" name="project_id" value={id} />
            <input name="note" className="input min-w-[14rem] flex-1" placeholder="Or say what the inspector needs to fix" aria-label="What the inspector needs to fix" required maxLength={1000} />
            <SubmitButton className="btn btn-outline" pendingText="Sending…">Send back</SubmitButton>
          </form>
        )}
      </section>

      {report.summary && (
        <Card title="Inspector’s summary">
          <p className="whitespace-pre-line text-sm leading-relaxed">{report.summary}</p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card title={`Checklist · ${passed} passed, ${failed} failed`} bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {checklist.map((c) => (
              <li key={c.id} className="flex items-start gap-3 px-5 py-3 text-sm">
                {c.result === 'pass' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : c.result === 'fail' ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                )}
                <div>
                  <p>{c.label}</p>
                  {c.note && <p className="mt-0.5 text-xs text-muted">{c.note}</p>}
                </div>
                <span className="ml-auto text-xs font-semibold uppercase text-muted">{c.result ?? 'n/a'}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Defects" icon={<AlertTriangle className="h-4 w-4" />}>
          {defects?.length ? (
            <ul className="space-y-3">
              {(defects as Defect[]).map((d) => (
                <li key={d.id} className="rounded-lg border border-line p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{d.title}</p>
                    <Badge status={d.severity} />
                  </div>
                  {d.detail && <p className="mt-1 text-xs text-muted">{d.detail}</p>}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Badge status={d.status} />
                    {staff && (
                      <form action={setDefectStatus} className="flex gap-1.5">
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <input type="hidden" name="defect_id" value={d.id} />
                        <select name="status" defaultValue={d.status} className="input py-1 text-xs">
                          <option value="open">Open</option>
                          <option value="fixed">Fixed</option>
                          <option value="verified">Verified fixed</option>
                        </select>
                        <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Set</SubmitButton>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No defects recorded.</p>
          )}
        </Card>
      </div>

      <Card
        title={`Evidence · ${media?.length ?? 0} files`}
        action={offSite ? <Badge tone="red">{offSite} taken away from the site</Badge> : <Badge tone="green"><MapPin className="h-3 w-3" /> All on site</Badge>}
      >
        {media?.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(media as Media[]).map((m) => (
              <MediaThumb key={m.id} media={m} />
            ))}
          </div>
        ) : (
          <Empty title="No evidence files" />
        )}
      </Card>

      {(rating || (isOwner && report.released_at)) && (
        <Card title={isOwner ? 'How was this inspection?' : 'Owner’s rating'}>
          {rating ? (
            <p className="text-sm"><b>{rating.stars} out of 5</b>{rating.comment ? `: ${rating.comment}` : ''}</p>
          ) : (
            <form action={rateVisit} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="visit_id" value={report.visit_id} />
              <input type="hidden" name="inspector_id" value={visit.inspector_id} />
              <label className="block">
                <span className="field-label">Your rating</span>
                <select name="stars" className="input" required defaultValue="">
                  <option value="" disabled>Choose</option>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} out of 5</option>)}
                </select>
              </label>
              <label className="block min-w-[14rem] flex-1"><span className="field-label">Comment (optional)</span><input name="comment" className="input" maxLength={500} /></label>
              <SubmitButton>Send rating</SubmitButton>
            </form>
          )}
        </Card>
      )}

      <Card title="Addenda" icon={<Clock className="h-4 w-4" />}>
        <p className="mb-4 text-xs text-muted">
          The report above can’t be edited. Corrections and follow-up notes are added here with their own date.
        </p>
        {addenda?.length ? (
          <ul className="mb-5 space-y-3">
            {(addenda as unknown as { id: string; body: string; created_at: string; author: { full_name: string | null } | null }[]).map((a) => (
              <li key={a.id} className="rounded-lg bg-ivory p-3 text-sm">
                <p className="whitespace-pre-line">{a.body}</p>
                <p className="mt-1 text-xs text-muted">
                  {a.author?.full_name ?? '—'} · {fmtDateTime(a.created_at)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-5 text-sm text-muted">No addenda.</p>
        )}
        {canAddend && (
          <form action={addAddendum} className="space-y-3">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="report_id" value={reportId} />
            <textarea name="body" className="input" placeholder="Add a correction or follow-up note…" required />
            <SubmitButton>Add addendum</SubmitButton>
          </form>
        )}
      </Card>
    </div>
  );
}
