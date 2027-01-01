import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { fmtDateTime } from '@/lib/format';

export const metadata = { title: 'Activity log' };
interface Row { id: string; what: string; at: string; who: string; staff: boolean; project: { id: string; code: string } | null }

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ who?: string; q?: string }> }) {
  const { supabase } = await requirePermission('activity');
  const { who = 'all', q = '' } = await searchParams;
  const [{ data: a }, { data: b }] = await Promise.all([
    supabase.from('audit_log').select('id, summary, created_at, actor:profiles!audit_log_actor_id_fkey(full_name), project:projects(id, code)').order('created_at', { ascending: false }).limit(300),
    supabase.from('activity').select('id, message, created_at, actor:profiles!activity_actor_id_fkey(full_name), project:projects(id, code)').order('created_at', { ascending: false }).limit(300),
  ]);
  type Raw = { id: string | number; summary?: string; message?: string; created_at: string; actor: { full_name: string | null } | null; project: { id: string; code: string } | null };
  const map = (r: Raw, staff: boolean): Row => ({ id: `${staff ? 's' : 'p'}${r.id}`, what: (staff ? r.summary : r.message) ?? '', at: r.created_at, who: r.actor?.full_name ?? 'Plumbline', staff, project: r.project });
  const term = q.trim().toLowerCase();
  const rows = [...((a ?? []) as unknown as Raw[]).map((r) => map(r, true)), ...((b ?? []) as unknown as Raw[]).map((r) => map(r, false))]
    .filter((r) => (who === 'all' || (who === 'staff') === r.staff) && (!term || `${r.what} ${r.who} ${r.project?.code ?? ''}`.toLowerCase().includes(term)))
    .sort((x, y) => y.at.localeCompare(x.at)).slice(0, 300);
  return (
    <div className="space-y-6">
      <PageHeader title="Activity log" subtitle="Who did what, and when. Entries can’t be edited or deleted." actions={<a href="/api/admin/export/activity" className="btn btn-outline">Export CSV</a>} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-2" aria-label="Filter activity">{[['all', 'Everything'], ['staff', 'Staff actions'], ['projects', 'Project events']].map(([k, l]) => <Link key={k} href={`?who=${k}`} aria-current={k === who ? 'page' : undefined} className={`btn btn-sm ${k === who ? 'btn-primary' : 'btn-outline'}`}>{l}</Link>)}</nav>
        <form className="flex gap-2"><input type="hidden" name="who" value={who} /><input name="q" type="search" defaultValue={q} className="input py-1.5 text-sm" placeholder="Person, project or action" aria-label="Search the log" /><button className="btn btn-outline btn-sm">Find</button></form>
      </div>
      <Card bodyClassName="p-0">
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => <li key={r.id} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[1fr_auto] sm:gap-4"><span>{r.what}<span className="block text-xs text-muted">{r.who}{r.project && <>, <Link href={`/app/projects/${r.project.id}`} className="font-semibold text-gold-600">{r.project.code}</Link></>}</span></span><span className="flex items-center gap-2 whitespace-nowrap text-xs text-muted">{r.staff && <Badge tone="navy">Staff</Badge>}{fmtDateTime(r.at)}</span></li>)}
          </ul>
        ) : <div className="p-5"><Empty title="Nothing matches" /></div>}
      </Card>
    </div>
  );
}
