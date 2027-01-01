import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Eye } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { Badge, Card, Progress } from '@/components/ui/primitives';
import { fmtDate, naira } from '@/lib/format';
import { RATING_LABEL, projectProgress } from '@/lib/status';

export const metadata = { title: 'View as client' };

interface Project {
  id: string; code: string; title: string; status: string; target_completion: string | null;
  milestones: { name: string; progress: number; status: string; sort_order: number }[];
  inspection_reports: { id: string; rating: string | null; released_at: string | null; visit: { milestone: { name: string } | null } | null }[];
  invoices: { id: string; number: string; amount_ngn: number; status: string; due_on: string | null }[];
  approvals: { id: string; title: string; status: string; amount_ngn: number | null }[];
  drawings: { id: string; title: string; revision: number; status: string }[];
}

/**
 * What this client sees in their portal, for answering "I can't see my report" calls.
 * Read only: it never signs staff in as the client, every opening is logged, and private
 * conversations and legal papers are left out.
 */
export default async function ViewAsClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requirePermission('clients');
  const [{ data: person }, { data: partner }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, role').eq('id', id).maybeSingle(),
    supabase.from('partners').select('id').eq('profile_id', id).maybeSingle(),
  ]);
  if (!person || person.role !== 'customer' || partner) notFound();
  await audit(supabase, user.id, 'client.viewed', `Viewed the portal as ${person.full_name}`);
  const { data } = await supabase.from('projects')
    .select('id, code, title, status, target_completion, milestones(name, progress, status, sort_order), inspection_reports(id, rating, released_at, visit:inspection_visits(milestone:milestones(name))), invoices(id, number, amount_ngn, status, due_on), approvals(id, title, status, amount_ngn), drawings(id, title, revision, status)')
    .eq('customer_id', id).neq('status', 'cancelled').order('created_at', { ascending: false });
  const projects = (data ?? []) as unknown as Project[];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold bg-gold-100 px-5 py-3 text-sm text-navy dark:text-ink">
        <p className="flex items-center gap-2"><Eye className="h-4 w-4" /> <span><b>You’re viewing what {person.full_name} sees.</b> Nothing here can be changed, and this visit is in the activity log. Messages and legal papers are left out.</span></p>
        <Link href={`/app/admin/people/${id}`} className="btn btn-outline btn-sm">Stop viewing</Link>
      </div>
      {projects.map((p) => {
        const reports = p.inspection_reports.filter((r) => r.released_at);
        const held = p.inspection_reports.length - reports.length;
        const invoices = p.invoices.filter((i) => i.status !== 'draft');
        const progress = projectProgress(p.milestones);
        return (
          <section key={p.id} className="space-y-4">
            <div className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold text-navy">{p.title}</h1><p className="text-xs text-muted">{p.code}, target completion {fmtDate(p.target_completion)}</p></div><Badge status={p.status} /></div>
              <p className="mb-1 mt-4 flex justify-between text-sm"><span>Progress</span><b>{progress}%</b></p><Progress value={progress} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Inspection reports">
                <ul className="space-y-2 text-sm">{reports.map((r) => <li key={r.id} className="flex justify-between gap-3"><span>{r.visit?.milestone?.name ?? 'Site inspection'}<span className="block text-xs text-muted">Released {fmtDate(r.released_at)}</span></span>{r.rating && <Badge status={r.rating}>{RATING_LABEL[r.rating]}</Badge>}</li>)}{!reports.length && <li className="text-muted">No reports yet.</li>}</ul>
                {held > 0 && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">Staff only: {held} report{held > 1 ? 's are' : ' is'} not released, so the client can’t see {held > 1 ? 'them' : 'it'}.</p>}
              </Card>
              <Card title="Payments"><ul className="space-y-2 text-sm">{invoices.map((i) => <li key={i.id} className="flex justify-between gap-3"><span>{i.number}, {naira(i.amount_ngn)}<span className="block text-xs text-muted">Due {fmtDate(i.due_on)}</span></span><Badge status={i.status} /></li>)}{!invoices.length && <li className="text-muted">No invoices.</li>}</ul></Card>
              <Card title="Waiting for their decision"><ul className="space-y-2 text-sm">{p.approvals.filter((a) => a.status === 'pending').map((a) => <li key={a.id}>{a.title}{a.amount_ngn ? `, ${naira(a.amount_ngn)}` : ''}</li>)}{p.drawings.filter((d) => d.status === 'shared').map((d) => <li key={d.id}>Drawing: {d.title}, revision {d.revision}</li>)}{!p.approvals.some((a) => a.status === 'pending') && !p.drawings.some((d) => d.status === 'shared') && <li className="text-muted">Nothing.</li>}</ul></Card>
              <Card title="Stages"><ul className="space-y-2 text-sm">{[...p.milestones].sort((a, b) => a.sort_order - b.sort_order).map((m) => <li key={m.name} className="flex justify-between gap-3"><span>{m.name}</span><Badge status={m.status} /></li>)}{!p.milestones.length && <li className="text-muted">No stages set.</li>}</ul></Card>
            </div>
          </section>
        );
      })}
      {!projects.length && <p className="card p-8 text-center text-sm text-muted">This client has no projects, so their portal is empty.</p>}
    </div>
  );
}
