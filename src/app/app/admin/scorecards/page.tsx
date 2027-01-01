import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { flaggedEvidence } from '@/lib/admin/evidence';

export const metadata = { title: 'Inspector scorecards' };
interface Visit {
  id: string; inspector_id: string; scheduled_for: string; status: string; conflict_declared_at: string | null;
  report: { submitted_at: string | null; return_count: number | null } | null;
  rating: { stars: number } | null;
}
const ON_TIME_MS = 60 * 60_000;

export default async function ScorecardsPage() {
  const { supabase } = await requirePermission('review');
  const [{ data: people }, { data: v }, evidence] = await Promise.all([
    supabase.from('profiles').select('id, full_name, avatar_url').eq('role', 'inspector').order('full_name'),
    supabase.from('inspection_visits').select('id, inspector_id, scheduled_for, status, conflict_declared_at, report:inspection_reports(submitted_at, return_count), rating:inspector_ratings(stars)').neq('status', 'cancelled'),
    flaggedEvidence(supabase),
  ]);
  const visits = (v ?? []) as unknown as Visit[];
  const avg = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);
  const cards = ((people ?? []) as { id: string; full_name: string | null; avatar_url: string | null }[]).map((p) => {
    const mine = visits.filter((x) => x.inspector_id === p.id);
    const started = mine.filter((x) => x.conflict_declared_at);
    const hours = started.filter((x) => x.report?.submitted_at).map((x) => (new Date(x.report!.submitted_at!).getTime() - new Date(x.conflict_declared_at!).getTime()) / 3_600_000);
    const stars = mine.flatMap((x) => (x.rating ? [x.rating.stars] : []));
    return {
      ...p, done: mine.filter((x) => ['submitted', 'released'].includes(x.status)).length,
      onTime: started.length ? Math.round((started.filter((x) => new Date(x.conflict_declared_at!).getTime() - new Date(x.scheduled_for).getTime() <= ON_TIME_MS).length / started.length) * 100) : null,
      speed: avg(hours), stars: avg(stars), ratings: stars.length,
      returned: mine.reduce((s, x) => s + Number(x.report?.return_count ?? 0), 0),
      late: mine.filter((x) => ['scheduled', 'in_progress'].includes(x.status) && new Date(x.scheduled_for).getTime() < Date.now() - 86_400_000).length,
      flags: evidence.flagged.filter((m) => m.visit?.inspector?.id === p.id && m.review?.outcome !== 'accepted').length,
    };
  });
  return (
    <div className="space-y-6">
      <PageHeader title="Inspector scorecards" subtitle="Visits come from the schedule, ratings from owners after a report is released. A visit counts as on time when it starts within an hour of the plan." />
      {cards.length ? (
        <Card bodyClassName="overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Inspector</th><th className="text-right">Visits done</th><th className="text-right">On time</th><th className="text-right">Report speed</th><th className="text-right">Owner rating</th><th className="text-right">Sent back</th><th className="text-right">Flagged photos</th><th className="text-right">Overdue now</th></tr></thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.id}>
                  <td><span className="flex items-center gap-3 font-medium"><ProfileAvatar name={c.full_name ?? ''} profileId={c.id} url={c.avatar_url} className="h-9 w-9 rounded-full" textClassName="text-xs" />{c.full_name}</span></td>
                  <td className="text-right">{c.done}</td>
                  <td className="text-right">{c.onTime == null ? '—' : `${c.onTime}%`}</td>
                  <td className="text-right">{c.speed == null ? '—' : c.speed < 48 ? `${c.speed.toFixed(1)} hours` : `${(c.speed / 24).toFixed(1)} days`}</td>
                  <td className="text-right">{c.stars == null ? '—' : <>{c.stars.toFixed(1)} <span className="text-xs text-muted">of 5, {c.ratings} rating{c.ratings === 1 ? '' : 's'}</span></>}</td>
                  <td className="text-right">{c.returned}</td>
                  <td className="text-right">{c.flags}</td>
                  <td className="text-right">{c.late ? <Badge tone="red">{c.late}</Badge> : 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : <Empty title="No inspectors yet" />}
    </div>
  );
}
