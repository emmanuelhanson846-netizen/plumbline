import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { Badge, Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime, titleCase } from '@/lib/format';
import { addComplaintNote, updateComplaint } from '../../manage-actions';

export const metadata = { title: 'Complaint' };
interface Complaint { id: string; number: string; subject: string; detail: string | null; raised_by: string; channel: string; category: string; priority: string; status: string; resolution: string | null; due_on: string | null; assigned_to: string | null; project_id: string | null; created_at: string; resolved_at: string | null; project: { code: string; title: string } | null }

export default async function ComplaintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireStaff();
  const [{ data }, { data: notes }, { data: staff }] = await Promise.all([
    supabase.from('complaints').select('*, project:projects(code, title)').eq('id', id).maybeSingle(),
    supabase.from('complaint_notes').select('id, body, created_at, author:profiles!complaint_notes_author_id_fkey(full_name)').eq('complaint_id', id).order('created_at'),
    supabase.from('profiles').select('id, full_name').in('role', ['ops', 'admin']).order('full_name'),
  ]);
  const c = data as unknown as Complaint | null;
  if (!c || (!can(profile, 'clients') && c.assigned_to !== profile.id)) notFound();
  return (
    <div className="space-y-6">
      <PageHeader title={c.subject} subtitle={`${c.number} from ${c.raised_by}, by ${titleCase(c.channel).toLowerCase()} on ${fmtDateTime(c.created_at)}`} actions={<Link href="/app/admin/complaints" className="btn btn-outline">All complaints</Link>} />
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card title="What happened" action={<Badge tone={c.status === 'resolved' ? 'green' : 'orange'}>{titleCase(c.status)}</Badge>}>
            <p className="whitespace-pre-line text-sm">{c.detail ?? 'No details were written down.'}</p>
            {c.project && <p className="mt-3 text-sm"><Link href={`/app/projects/${c.project_id}`} className="font-semibold text-gold-600">{c.project.code}: {c.project.title}</Link></p>}
            {c.resolution && <p className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><b>How it was settled:</b> {c.resolution}</p>}
          </Card>
          <Card title="Notes for staff">
            <ul className="space-y-3">
              {((notes ?? []) as unknown as { id: string; body: string; created_at: string; author: { full_name: string | null } | null }[]).map((n) => <li key={n.id} className="rounded-lg bg-ivory p-3 text-sm"><p className="whitespace-pre-line">{n.body}</p><p className="mt-1 text-xs text-muted">{n.author?.full_name}, {fmtDateTime(n.created_at)}</p></li>)}
            </ul>
            <form action={addComplaintNote} className="mt-4 space-y-3"><input type="hidden" name="complaint_id" value={id} /><textarea name="body" className="input" rows={2} placeholder="Add a note. The client can’t see it." aria-label="Note" required /><SubmitButton className="btn btn-outline">Add note</SubmitButton></form>
          </Card>
        </div>
        <Card title="Handle it">
          <form action={updateComplaint} className="space-y-4">
            <input type="hidden" name="complaint_id" value={id} />
            <Field label="Given to"><select name="assigned_to" className="input" defaultValue={c.assigned_to ?? ''}><option value="">Nobody yet</option>{(staff ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Priority"><select name="priority" className="input" defaultValue={c.priority}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></Field>
              <Field label="Settle by"><input name="due_on" type="date" className="input" defaultValue={c.due_on ?? ''} /></Field>
            </div>
            <Field label="Status"><select name="status" className="input" defaultValue={c.status}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></Field>
            <Field label="How was it settled?" hint="Needed before you can mark it resolved."><textarea name="resolution" rows={3} className="input" defaultValue={c.resolution ?? ''} /></Field>
            <SubmitButton>Save</SubmitButton>
          </form>
        </Card>
      </div>
    </div>
  );
}
