import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { Badge, Card, Empty, PageHeader, Progress } from '@/components/ui/primitives';
import { fmtDate, naira, titleCase } from '@/lib/format';
import { projectProgress } from '@/lib/status';

export const metadata = { title: 'Projects' };

interface Row {
  id: string; code: string; title: string; status: string; service: string; budget_ngn: number | null; fee_ngn: number | null; target_completion: string | null;
  customer: { full_name: string | null } | null; pm: { full_name: string | null } | null;
  milestones: { name: string; progress: number; status: string; sort_order: number }[];
}
const STATUSES = ['all', 'active', 'on_hold', 'completed', 'cancelled'];

export default async function AdminProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase, profile } = await requireStaff();
  const { status = 'all' } = await searchParams;
  const [{ data }, { data: spend }] = await Promise.all([
    supabase.from('projects').select('id, code, title, status, service, budget_ngn, fee_ngn, target_completion, customer:profiles!projects_customer_id_fkey(full_name), pm:profiles!projects_project_manager_id_fkey(full_name), milestones(name, progress, status, sort_order)').order('created_at', { ascending: false }),
    supabase.from('expenses').select('project_id, amount_ngn'),
  ]);
  const all = (data ?? []) as unknown as Row[];
  const rows = status === 'all' ? all : all.filter((p) => p.status === status);
  const spent = new Map<string, number>();
  for (const e of (spend ?? []) as { project_id: string; amount_ngn: number }[]) spent.set(e.project_id, (spent.get(e.project_id) ?? 0) + Number(e.amount_ngn));
  const edit = can(profile, 'projects');

  return (
    <div>
      <PageHeader title="Projects" subtitle="Every project with its stage, team, budget and status." actions={edit && <Link href="/app/admin/projects/new" className="btn btn-primary"><PlusCircle className="h-4 w-4" /> New project</Link>} />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filter by status">
        {STATUSES.map((s) => (
          <Link key={s} href={`?status=${s}`} aria-current={s === status ? 'page' : undefined} className={`btn btn-sm ${s === status ? 'btn-primary' : 'btn-outline'}`}>
            {titleCase(s)} {s === 'all' ? all.length : all.filter((p) => p.status === s).length}
          </Link>
        ))}
      </nav>
      <Card bodyClassName="p-0">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Project</th><th>Owner</th><th>Manager</th><th>Stage</th><th>Budget spent</th><th>Target</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.map((p) => {
                  const stages = [...p.milestones].sort((a, b) => a.sort_order - b.sort_order);
                  const now = stages.find((m) => m.status === 'in_progress' || m.status === 'delayed') ?? stages.find((m) => m.status !== 'completed');
                  const used = spent.get(p.id) ?? 0;
                  const late = p.status === 'active' && p.target_completion && new Date(p.target_completion).getTime() < Date.now();
                  return (
                    <tr key={p.id}>
                      <td><Link href={`/app/projects/${p.id}`} className="font-medium text-navy hover:text-gold-600">{p.title}</Link><p className="text-xs text-muted">{p.code}, {titleCase(p.service).toLowerCase()}</p></td>
                      <td>{p.customer?.full_name}</td>
                      <td>{p.pm?.full_name ?? <span className="text-muted">Not assigned</span>}</td>
                      <td className="min-w-[11rem]">
                        {stages.length ? <><p className="mb-1 text-xs">{now?.name ?? 'All stages done'} · {projectProgress(stages)}%</p><Progress value={projectProgress(stages)} /></> : <span className="text-xs text-muted">No stages</span>}
                      </td>
                      <td className="whitespace-nowrap">{p.budget_ngn ? <>{naira(used, true)} of {naira(p.budget_ngn, true)}<p className={`text-xs ${used > p.budget_ngn ? 'font-semibold text-red-600' : 'text-muted'}`}>{Math.round((used / p.budget_ngn) * 100)}%</p></> : '—'}</td>
                      <td className={`whitespace-nowrap ${late ? 'font-semibold text-red-600' : ''}`}>{fmtDate(p.target_completion)}</td>
                      <td><Badge status={p.status} /></td>
                      <td>{edit && <Link href={`/app/admin/projects/${p.id}`} className="btn btn-outline btn-sm">Edit</Link>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="p-5"><Empty title="No projects with this status" /></div>}
      </Card>
    </div>
  );
}
