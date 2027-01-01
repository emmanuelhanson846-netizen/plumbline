import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime } from '@/lib/format';
import { closeSafety } from '../../projects/[id]/actions';

interface Row {
  id: string;
  project_id: string;
  title: string;
  detail: string | null;
  level: string;
  status: string;
  observed_at: string;
  project: { title: string } | null;
}

export default async function AllSafetyPage() {
  const { supabase } = await requirePermission('review');
  const { data } = await supabase
    .from('safety_observations')
    .select('id, project_id, title, detail, level, status, observed_at, project:projects(title)')
    .order('observed_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const open = rows.filter((r) => r.status === 'open');

  return (
    <div className="space-y-6">
      <PageHeader title="Safety" subtitle="Hazards recorded on site across all projects." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Open" value={open.length} tone="orange" />
        <StatCard label="High risk, open" value={open.filter((r) => r.level === 'high').length} tone="red" />
        <StatCard label="Resolved" value={rows.length - open.length} tone="green" />
      </div>
      <Card bodyClassName="p-0">
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((o) => (
              <li key={o.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{o.title}</p>
                    <Badge status={o.level}>{o.level} risk</Badge>
                    <Badge status={o.status} />
                  </div>
                  {o.detail && <p className="mt-1 text-sm text-muted">{o.detail}</p>}
                  <p className="mt-1 text-xs text-muted">
                    <Link href={`/app/projects/${o.project_id}/safety`} className="font-medium text-navy hover:text-gold-600">{o.project?.title}</Link> · {fmtDateTime(o.observed_at)}
                  </p>
                </div>
                {o.status === 'open' && (
                  <form action={closeSafety}>
                    <input type="hidden" name="returnTo" value="/app/admin/safety" />
                    <input type="hidden" name="safety_id" value={o.id} />
                    <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Mark resolved</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5"><Empty title="No safety observations" /></div>
        )}
      </Card>
    </div>
  );
}
