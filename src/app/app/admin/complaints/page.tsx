import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { Badge, Card, Empty, Field, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, titleCase } from '@/lib/format';
import { logComplaint } from '../manage-actions';

export const metadata = { title: 'Complaints' };
interface Row { id: string; number: string; subject: string; raised_by: string; category: string; priority: string; status: string; due_on: string | null; created_at: string; resolved_at: string | null; assigned_to: string | null; project: { code: string } | null; assignee: { full_name: string | null } | null }

export default async function ComplaintsPage() {
  const { supabase, profile } = await requireStaff();
  const manage = can(profile, 'clients');
  const [{ data }, { data: staff }, { data: projects }] = await Promise.all([
    supabase.from('complaints').select('id, number, subject, raised_by, category, priority, status, due_on, created_at, resolved_at, assigned_to, project:projects(code), assignee:profiles!complaints_assigned_to_fkey(full_name)').order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name').in('role', ['ops', 'admin']).order('full_name'),
    supabase.from('projects').select('id, code, title').order('code'),
  ]);
  // Reviewers and finance see only what has been given to them.
  const rows = ((data ?? []) as unknown as Row[]).filter((c) => manage || c.assigned_to === profile.id);
  const open = rows.filter((c) => c.status !== 'resolved');
  const closed = rows.filter((c) => c.resolved_at);
  const days = closed.length ? closed.reduce((s, c) => s + (new Date(c.resolved_at!).getTime() - new Date(c.created_at).getTime()) / 86_400_000, 0) / closed.length : null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-6">
      <PageHeader title="Complaints and disputes" subtitle="Log it, give it to someone, and write down how it was settled." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Open" value={open.length} tone="orange" />
        <StatCard label="Not assigned" value={open.filter((c) => !c.assigned_to).length} tone="red" />
        <StatCard label="Average time to settle" value={days == null ? '—' : `${days.toFixed(1)} days`} tone="green" />
      </div>
      <Card bodyClassName="p-0">
        {rows.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Complaint</th><th>From</th><th>Project</th><th>Given to</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {[...open, ...rows.filter((c) => c.status === 'resolved')].map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/app/admin/complaints/${c.id}`} className="font-medium text-navy hover:text-gold-600">{c.subject}</Link><p className="text-xs text-muted">{c.number}, {titleCase(c.category).toLowerCase()}{c.priority === 'high' && <b className="text-red-600">, high priority</b>}</p></td>
                  <td>{c.raised_by}</td><td>{c.project?.code ?? '—'}</td><td>{c.assignee?.full_name ?? <span className="text-red-600">Nobody yet</span>}</td>
                  <td className={`whitespace-nowrap ${c.status !== 'resolved' && c.due_on && c.due_on < today ? 'font-semibold text-red-600' : ''}`}>{fmtDate(c.due_on)}</td>
                  <td><Badge tone={c.status === 'resolved' ? 'green' : c.status === 'open' ? 'red' : 'orange'}>{titleCase(c.status)}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="No complaints" /></div>}
      </Card>
      {manage && (
        <Card title="Log a complaint">
          <form action={logComplaint} className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2"><Field label="What is it about?"><input name="subject" className="input" required minLength={3} maxLength={160} /></Field></div>
            <Field label="Who complained?"><input name="raised_by" className="input" required minLength={2} /></Field>
            <Field label="Project"><select name="project_id" className="input"><option value="">Not about a project</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.code}: {p.title}</option>)}</select></Field>
            <Field label="Type"><select name="category" className="input">{['late_report', 'report_quality', 'conduct', 'billing', 'contractor_dispute', 'other'].map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></Field>
            <Field label="How did it come in?"><select name="channel" className="input">{['phone', 'whatsapp', 'email', 'portal', 'in_person'].map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></Field>
            <Field label="Give it to"><select name="assigned_to" className="input"><option value="">Nobody yet</option>{(staff ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>
            <Field label="Priority"><select name="priority" className="input" defaultValue="normal"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></Field>
            <Field label="Settle by"><input name="due_on" type="date" className="input" /></Field>
            <div className="sm:col-span-3"><Field label="What happened?"><textarea name="detail" rows={3} className="input" /></Field></div>
            <div><SubmitButton>Log complaint</SubmitButton></div>
          </form>
        </Card>
      )}
    </div>
  );
}
