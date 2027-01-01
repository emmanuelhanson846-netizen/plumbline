import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { MaterialsTable, type MaterialRow } from '@/components/project/materials-table';

type Row = MaterialRow & { project_id: string; project: { title: string } | null };

export default async function AllMaterialsPage() {
  const { supabase } = await requirePermission('projects');
  const { data } = await supabase.from('inventory_items').select('*, project:projects(title)').order('last_checked_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];

  const shortfalls = rows.filter((r) => Number(r.qty_invoiced) > Number(r.qty_delivered));
  const byProject = new Map<string, { title: string; rows: Row[] }>();
  for (const r of rows) {
    const p = byProject.get(r.project_id) ?? { title: r.project?.title ?? 'Project', rows: [] };
    p.rows.push(r);
    byProject.set(r.project_id, p);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Materials" subtitle="Invoiced vs delivered vs used, across every project." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Materials tracked" value={rows.length} tone="navy" />
        <StatCard label="Projects with checks" value={byProject.size} tone="blue" />
        <StatCard label="Shortfalls found" value={shortfalls.length} sub="Invoiced but not delivered" tone="red" />
      </div>
      {byProject.size ? (
        [...byProject.entries()].map(([id, p]) => (
          <Card key={id} title={p.title} action={<Link href={`/app/projects/${id}/materials`} className="text-sm font-semibold text-gold-600">Open</Link>} bodyClassName="p-0">
            <div className="overflow-x-auto"><MaterialsTable rows={p.rows} /></div>
          </Card>
        ))
      ) : (
        <Empty title="No materials checks yet">Inspectors record them from a project’s Materials tab.</Empty>
      )}
    </div>
  );
}
