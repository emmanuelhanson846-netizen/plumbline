import Link from 'next/link';
import { Dices } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate } from '@/lib/format';
import { finishSpotCheck, pickSpotCheck } from '../manage-actions';

export const metadata = { title: 'Spot checks' };
interface Row {
  id: string; report_id: string; project_id: string; status: string; note: string | null; created_at: string; checked_at: string | null;
  project: { code: string; title: string } | null;
  report: { submitted_at: string | null; visit: { inspector: { full_name: string | null } | null; milestone: { name: string } | null } | null } | null;
}

export default async function SpotChecksPage() {
  const { supabase } = await requirePermission('review');
  const { data } = await supabase.from('spot_checks').select('id, report_id, project_id, status, note, created_at, checked_at, project:projects(code, title), report:inspection_reports(submitted_at, visit:inspection_visits(inspector:profiles!inspection_visits_inspector_id_fkey(full_name), milestone:milestones(name)))').order('created_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const open = rows.filter((r) => r.status === 'open'), done = rows.filter((r) => r.status !== 'open');
  const what = (r: Row) => `${r.project?.code}, ${r.report?.visit?.milestone?.name ?? 'general visit'}, by ${r.report?.visit?.inspector?.full_name ?? 'unknown'}`;
  return (
    <div className="space-y-6">
      <PageHeader title="Spot checks" subtitle="Pick a submitted report at random and check it yourself: call the owner, or visit the site and compare it with the photos." actions={<form action={pickSpotCheck}><SubmitButton pendingText="Picking…"><Dices className="h-4 w-4" /> Pick a report at random</SubmitButton></form>} />
      <Card title={`To check: ${open.length}`} bodyClassName="p-0">
        {open.length ? (
          <ul className="divide-y divide-line">
            {open.map((r) => (
              <li key={r.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_1.2fr]">
                <div className="text-sm"><Link href={`/app/projects/${r.project_id}/inspections/${r.report_id}`} className="font-semibold text-navy hover:text-gold-600">{r.project?.title}</Link><p className="text-xs text-muted">{what(r)}. Picked {fmtDate(r.created_at)}.</p></div>
                <form action={finishSpotCheck} className="flex flex-wrap gap-2">
                  <input type="hidden" name="check_id" value={r.id} /><input type="hidden" name="project_id" value={r.project_id} />
                  <input name="note" className="input min-w-[12rem] flex-1 py-1.5 text-sm" placeholder="What did you check, and what did you find?" aria-label="Findings" required />
                  <SubmitButton name="status" value="passed" className="btn btn-primary btn-sm" pendingText="…">Passed</SubmitButton>
                  <SubmitButton name="status" value="failed" className="btn btn-outline btn-sm" pendingText="…">Failed</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : <div className="p-5"><Empty title="Nothing picked">Checking about one report in ten keeps standards honest.</Empty></div>}
      </Card>
      <Card title="Results" bodyClassName="p-0">
        {done.length ? (
          <ul className="divide-y divide-line">
            {done.map((r) => <li key={r.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm"><span>{what(r)}<span className="block text-xs text-muted">{r.note} ({fmtDate(r.checked_at)})</span></span><Badge tone={r.status === 'passed' ? 'green' : 'red'}>{r.status === 'passed' ? 'Passed' : 'Failed'}</Badge></li>)}
          </ul>
        ) : <p className="px-5 py-6 text-sm text-muted">No results yet.</p>}
      </Card>
    </div>
  );
}
