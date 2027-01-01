import Link from 'next/link';
import { Lock } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Badge, Card, Empty } from '@/components/ui/primitives';
import { fmtDate, fmtTime } from '@/lib/format';
import { RATING_LABEL } from '@/lib/status';

export default async function InspectionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProject(id);
  const base = `/app/projects/${id}`;

  const [{ data: visits }, { data: reports }] = await Promise.all([
    supabase
      .from('inspection_visits')
      .select('id, scheduled_for, status, milestone:milestones(name), inspector:profiles!inspection_visits_inspector_id_fkey(full_name)')
      .eq('project_id', id)
      .order('scheduled_for', { ascending: false }),
    supabase.from('inspection_reports').select('id, visit_id, rating, status, submitted_at, released_at').eq('project_id', id),
  ]);

  type Row = {
    id: string;
    scheduled_for: string;
    status: string;
    milestone: { name: string } | null;
    inspector: { full_name: string | null } | null;
  };
  type Rep = { id: string; visit_id: string; rating: string | null; status: string; released_at: string | null };
  const byVisit = new Map<string, Rep>(((reports ?? []) as Rep[]).map((r) => [r.visit_id, r]));
  const rows = (visits ?? []) as unknown as Row[];

  return (
    <Card title="Inspection visits and reports" bodyClassName="p-0">
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Visit</th>
                <th>Inspector</th>
                <th>Status</th>
                <th>Result</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const r = byVisit.get(v.id);
                const awaiting = r?.status === 'submitted' && !r.released_at;
                const ownVisit = profile.role === 'inspector';
                return (
                  <tr key={v.id}>
                    <td className="font-medium">{v.milestone?.name ?? 'General inspection'}</td>
                    <td className="whitespace-nowrap">
                      {fmtDate(v.scheduled_for)} <span className="text-muted">· {fmtTime(v.scheduled_for)}</span>
                    </td>
                    <td>{v.inspector?.full_name ?? '—'}</td>
                    <td>
                      {r?.released_at ? (
                        <Badge status="released">Released {fmtDate(r.released_at)}</Badge>
                      ) : awaiting ? (
                        <Badge status="submitted">Awaiting review</Badge>
                      ) : (
                        <Badge status={v.status} />
                      )}
                    </td>
                    <td>{r?.rating ? <Badge status={r.rating}>{RATING_LABEL[r.rating]}</Badge> : <span className="text-muted">—</span>}</td>
                    <td className="text-right">
                      {r && r.status === 'submitted' ? (
                        <Link href={`${base}/inspections/${r.id}`} className="btn btn-outline btn-sm">
                          <Lock className="h-3.5 w-3.5" /> View report
                        </Link>
                      ) : ownVisit && (v.status === 'scheduled' || v.status === 'in_progress') ? (
                        <Link href={`/app/visits/${v.id}`} className="btn btn-primary btn-sm">
                          Open capture
                        </Link>
                      ) : isStaffRole(profile.role) && r ? (
                        <span className="text-xs text-muted">Inspector is drafting</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-5">
          <Empty title="No inspections yet">Your first visit will appear here once it’s scheduled.</Empty>
        </div>
      )}
    </Card>
  );
}
