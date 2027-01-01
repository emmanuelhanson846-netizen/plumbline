import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { fmtDate, naira, timeAgo, titleCase } from '@/lib/format';

export const metadata = { title: 'Approvals, drawings and legal' };

type Project = { id: string; code: string; title: string; customer: { full_name: string | null } | null } | null;
interface Approval { id: string; title: string; amount_ngn: number | null; requested_by_name: string | null; created_at: string; project: Project }
interface Drawing { id: string; title: string; revision: number; status: string; client_note: string | null; created_at: string; uploader: { full_name: string | null } | null; project: Project }
interface Matter { id: string; title: string; status: string; updated_at: string; lawyer: { full_name: string | null } | null; project: Project }

const ON = 'project:projects(id, code, title, customer:profiles!projects_customer_id_fkey(full_name))';

/** What owners, architects, engineers and lawyers are working through, across every project. */
export default async function DecisionsPage() {
  const { supabase } = await requirePermission('projects');
  const [{ data: a }, { data: d }, { data: l }] = await Promise.all([
    supabase.from('approvals').select(`id, title, amount_ngn, requested_by_name, created_at, ${ON}`).eq('status', 'pending').order('created_at'),
    supabase.from('drawings').select(`id, title, revision, status, client_note, created_at, uploader:profiles!drawings_uploaded_by_fkey(full_name), ${ON}`).order('created_at', { ascending: false }).limit(200),
    supabase.from('legal_matters').select(`id, title, status, updated_at, lawyer:profiles!legal_matters_lawyer_profile_id_fkey(full_name), ${ON}`).order('updated_at', { ascending: false }).limit(200),
  ]);
  const approvals = (a ?? []) as unknown as Approval[];
  const drawings = (d ?? []) as unknown as Drawing[];
  const matters = (l ?? []) as unknown as Matter[];
  const waiting = drawings.filter((x) => x.status === 'shared');
  const where = (p: Project, tab: string) => <><Link href={`/app/projects/${p?.id}/${tab}`} className="font-semibold text-gold-600">{p?.code}</Link><span className="block text-xs text-muted">{p?.customer?.full_name}</span></>;

  return (
    <div className="space-y-6">
      <PageHeader title="Approvals, drawings and legal" subtitle="What owners still have to decide, every drawing from the architects and engineers, and where each legal matter stands." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Approvals with owners" value={approvals.length} tone="orange" />
        <StatCard label="Drawings waiting for an owner" value={waiting.length} tone="gold" />
        <StatCard label="Open legal matters" value={matters.filter((m) => m.status !== 'closed').length} tone="navy" />
      </div>
      <Card title="Waiting for the owner’s approval" bodyClassName="p-0">
        {approvals.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Request</th><th>Project</th><th className="text-right">Amount</th><th>Asked</th></tr></thead>
            <tbody>{approvals.map((x) => <tr key={x.id}><td className="font-medium">{x.title}{x.requested_by_name && <span className="block text-xs font-normal text-muted">From {x.requested_by_name}</span>}</td><td>{where(x.project, 'approvals')}</td><td className="text-right">{x.amount_ngn ? naira(x.amount_ngn) : '–'}</td><td className="whitespace-nowrap">{timeAgo(x.created_at)}</td></tr>)}</tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="Nothing is waiting" /></div>}
      </Card>
      <Card title="Drawings" bodyClassName="p-0">
        {drawings.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Drawing</th><th>Project</th><th>Shared by</th><th>Shared</th><th>Status</th></tr></thead>
            <tbody>{[...waiting, ...drawings.filter((x) => x.status !== 'shared')].map((x) => <tr key={x.id}><td className="font-medium">{x.title}<span className="block text-xs font-normal text-muted">Revision {x.revision}</span></td><td>{where(x.project, 'drawings')}</td><td>{x.uploader?.full_name}</td><td className="whitespace-nowrap">{fmtDate(x.created_at)}</td><td><Badge status={x.status}>{x.status === 'shared' ? 'With the owner' : titleCase(x.status)}</Badge>{x.client_note && <p className="mt-1 max-w-xs text-xs text-muted">{x.client_note}</p>}</td></tr>)}</tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="No drawings yet" /></div>}
      </Card>
      <Card title="Legal matters" bodyClassName="p-0">
        {matters.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Matter</th><th>Project</th><th>Lawyer</th><th>Last update</th><th>Status</th></tr></thead>
            <tbody>{matters.map((x) => <tr key={x.id}><td className="font-medium">{x.title}</td><td>{where(x.project, 'legal')}</td><td>{x.lawyer?.full_name}</td><td className="whitespace-nowrap">{fmtDate(x.updated_at)}</td><td><Badge status={x.status} /></td></tr>)}</tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="No legal matters" /></div>}
        <p className="border-t border-line px-5 py-3 text-xs text-muted">This list shows progress only. What the owner and their lawyer write to each other isn’t shown here.</p>
      </Card>
    </div>
  );
}
