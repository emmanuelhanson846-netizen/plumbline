import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate } from '@/lib/format';
import { setDefectStatus } from '../../projects/[id]/actions';

export const metadata = { title: 'Defects' };
interface Row { id: string; report_id: string; project_id: string; title: string; detail: string | null; severity: string; status: string; created_at: string; project: { code: string; title: string } | null }
const RANK: Record<string, number> = { urgent: 0, major: 1, minor: 2 };
const VIEWS = { open: 'Open', fixed: 'Fixed, to confirm', verified: 'Confirmed fixed' } as const;

export default async function DefectsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { supabase } = await requirePermission('review');
  const { view: v } = await searchParams;
  const view = v && v in VIEWS ? (v as keyof typeof VIEWS) : 'open';
  const { data } = await supabase.from('defects').select('id, report_id, project_id, title, detail, severity, status, created_at, project:projects(code, title)').order('created_at');
  const all = (data ?? []) as unknown as Row[];
  const open = all.filter((d) => d.status === 'open');
  const rows = all.filter((d) => d.status === view).sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.created_at.localeCompare(b.created_at));
  const age = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

  return (
    <div className="space-y-6">
      <PageHeader title="Defects" subtitle="Every defect found by inspectors, worst first." actions={<a href="/api/admin/export/defects" className="btn btn-outline">Export CSV</a>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Open" value={open.length} tone="orange" />
        <StatCard label="Urgent and open" value={open.filter((d) => d.severity === 'urgent').length} tone="red" />
        <StatCard label="Open for over 30 days" value={open.filter((d) => age(d.created_at) > 30).length} tone="gold" />
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Filter defects">
        {Object.entries(VIEWS).map(([k, l]) => <Link key={k} href={`?view=${k}`} aria-current={k === view ? 'page' : undefined} className={`btn btn-sm ${k === view ? 'btn-primary' : 'btn-outline'}`}>{l} {all.filter((d) => d.status === k).length}</Link>)}
      </nav>
      <Card bodyClassName="p-0">
        {rows.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Defect</th><th>Project</th><th>Severity</th><th>Found</th><th /></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td><Link href={`/app/projects/${d.project_id}/inspections/${d.report_id}`} className="font-medium text-navy hover:text-gold-600">{d.title}</Link>{d.detail && <p className="max-w-md text-xs text-muted">{d.detail}</p>}</td>
                  <td>{d.project?.code}<p className="text-xs text-muted">{d.project?.title}</p></td>
                  <td><Badge status={d.severity} /></td>
                  <td className="whitespace-nowrap">{fmtDate(d.created_at)}<p className={`text-xs ${view === 'open' && age(d.created_at) > 30 ? 'font-semibold text-red-600' : 'text-muted'}`}>{age(d.created_at)} days ago</p></td>
                  <td>
                    <form action={setDefectStatus} className="flex gap-1.5">
                      <input type="hidden" name="returnTo" value="/app/admin/defects" /><input type="hidden" name="defect_id" value={d.id} />
                      <select name="status" aria-label="Status" defaultValue={d.status} className="input py-1 text-xs"><option value="open">Open</option><option value="fixed">Fixed</option><option value="verified">Confirmed fixed</option></select>
                      <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Set</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="Nothing here" /></div>}
      </Card>
    </div>
  );
}
