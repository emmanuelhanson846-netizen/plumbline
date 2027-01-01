import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Badge, Card, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime } from '@/lib/format';
import { addSafety, closeSafety } from '../actions';

interface Observation {
  id: string;
  title: string;
  detail: string | null;
  level: string;
  status: string;
  observed_at: string;
  closed_at: string | null;
}

export default async function SafetyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProject(id);
  const staff = isStaffRole(profile.role);
  const canLog = staff || profile.role === 'inspector';
  const returnTo = `/app/projects/${id}/safety`;

  const { data } = await supabase
    .from('safety_observations')
    .select('*')
    .eq('project_id', id)
    .order('observed_at', { ascending: false });
  const rows = (data ?? []) as Observation[];

  return (
    <div className="space-y-6">
      <Card title="Safety observations" bodyClassName="p-0">
        <p className="border-b border-line px-5 py-3 text-xs text-muted">
          Hazards noticed on site — open edges, unsafe scaffolding, exposed wiring. The contractor is responsible for site
          safety; we record what we see so it can be fixed.
        </p>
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
                    Observed {fmtDateTime(o.observed_at)}
                    {o.closed_at ? ` · closed ${fmtDateTime(o.closed_at)}` : ''}
                  </p>
                </div>
                {staff && o.status === 'open' && (
                  <form action={closeSafety}>
                    <input type="hidden" name="returnTo" value={returnTo} />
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

      {canLog && (
        <Card title="Log an observation">
          <form action={addSafety} className="grid gap-4 sm:grid-cols-3">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="project_id" value={id} />
            <label className="block sm:col-span-2">
              <span className="field-label">What did you see?</span>
              <input name="title" className="input" placeholder="No guard rail on first-floor slab edge" required />
            </label>
            <label className="block">
              <span className="field-label">Risk</span>
              <select name="level" className="input" defaultValue="medium">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="block sm:col-span-3">
              <span className="field-label">Details</span>
              <textarea name="detail" className="input" />
            </label>
            <div><SubmitButton>Log observation</SubmitButton></div>
          </form>
        </Card>
      )}
    </div>
  );
}
