import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime, shortHash } from '@/lib/format';
import { RATING_LABEL } from '@/lib/status';
import { releaseReport, sendBackReport } from '../../projects/[id]/actions';

interface Row {
  id: string;
  project_id: string;
  rating: string | null;
  submitted_at: string;
  report_hash: string | null;
  return_count: number | null;
  media: { id: string; off_site: boolean }[];
  defects: { id: string }[];
  project: { title: string; code: string } | null;
  visit: { scheduled_for: string; milestone: { name: string } | null; inspector: { full_name: string | null } | null } | null;
}

export default async function ReviewQueuePage() {
  const { supabase } = await requirePermission('review');
  const { data } = await supabase
    .from('inspection_reports')
    .select(
      'id, project_id, rating, submitted_at, report_hash, return_count, media(id, off_site), defects(id), project:projects(title, code), visit:inspection_visits(scheduled_for, milestone:milestones(name), inspector:profiles!inspection_visits_inspector_id_fkey(full_name))',
    )
    .eq('status', 'submitted')
    .is('released_at', null)
    .order('submitted_at');
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div>
      <PageHeader
        title="Review queue"
        subtitle="Submitted reports waiting for a quality check before the owner sees them. Release it, or send it back with a note. If you send it back, the version the inspector submitted is kept."
      />
      <Card bodyClassName="p-0">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Project</th><th>Stage</th><th>Inspector</th><th>Submitted</th><th>Rating</th><th>Evidence</th><th>Fingerprint</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <p className="font-medium">{r.project?.title}</p>
                      <p className="text-xs text-muted">{r.project?.code}</p>
                    </td>
                    <td>{r.visit?.milestone?.name ?? 'General'}</td>
                    <td>{r.visit?.inspector?.full_name}</td>
                    <td className="whitespace-nowrap">{fmtDateTime(r.submitted_at)}</td>
                    <td>{r.rating && <Badge status={r.rating}>{RATING_LABEL[r.rating]}</Badge>}</td>
                    <td className="whitespace-nowrap text-xs">
                      {r.media.length} photo{r.media.length === 1 ? '' : 's'}, {r.defects.length} defect{r.defects.length === 1 ? '' : 's'}
                      {r.media.some((m) => m.off_site) && <span className="block font-semibold text-red-600">{r.media.filter((m) => m.off_site).length} away from site</span>}
                      {Boolean(r.return_count) && <span className="block text-muted">Sent back {r.return_count} time{r.return_count === 1 ? '' : 's'}</span>}
                    </td>
                    <td className="font-mono text-xs">{shortHash(r.report_hash)}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Link href={`/app/projects/${r.project_id}/inspections/${r.id}`} className="btn btn-outline btn-sm">Open</Link>
                        <form action={releaseReport}>
                          <input type="hidden" name="returnTo" value="/app/admin/review" />
                          <input type="hidden" name="report_id" value={r.id} />
                          <SubmitButton className="btn btn-gold btn-sm" pendingText="…">Release</SubmitButton>
                        </form>
                      </div>
                      <details className="mt-2 text-right">
                        <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Send back…</summary>
                        <form action={sendBackReport} className="mt-2 flex w-64 flex-col gap-2 text-left">
                          <input type="hidden" name="returnTo" value="/app/admin/review" />
                          <input type="hidden" name="report_id" value={r.id} />
                          <input type="hidden" name="project_id" value={r.project_id} />
                          <textarea name="note" className="input text-sm" rows={3} placeholder="What should the inspector fix?" aria-label="What should the inspector fix?" required maxLength={1000} />
                          <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Send back to inspector</SubmitButton>
                        </form>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="Nothing to review">Submitted reports will appear here.</Empty></div>
        )}
      </Card>
    </div>
  );
}
