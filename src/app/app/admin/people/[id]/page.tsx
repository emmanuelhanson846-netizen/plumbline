import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Eye } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, fmtDateTime, titleCase } from '@/lib/format';
import { STAFF_ROLES, can, staffRoleOf } from '@/lib/permissions';
import { suspendAccount, updateAccess } from '../../manage-actions';

export const metadata = { title: 'Person' };
interface P { id: string; full_name: string | null; email: string | null; phone: string | null; role: string; staff_role: string | null; suspended_at: string | null; suspended_reason: string | null; identity_status: string; created_at: string }

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await requirePermission('people', 'clients');
  const [{ data }, { data: owned }, { data: team }, { data: partner }, { data: log }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, role, staff_role, suspended_at, suspended_reason, identity_status, created_at').eq('id', id).maybeSingle(),
    supabase.from('projects').select('id, code, title, status').eq('customer_id', id),
    supabase.from('project_team').select('project_id, role, project:projects(code, title)').eq('profile_id', id),
    supabase.from('partners').select('id, partner_type, status, registration_body, registration_number, next_review_on').eq('profile_id', id).maybeSingle(),
    can(profile, 'activity') ? supabase.from('audit_log').select('id, summary, created_at').eq('actor_id', id).order('created_at', { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
  ]);
  const p = data as P | null;
  if (!p) notFound();
  const manage = can(profile, 'people') && p.id !== user.id;
  const client = p.role === 'customer' && !partner;
  return (
    <div className="space-y-6">
      <PageHeader title={p.full_name ?? 'Account'} subtitle={`${p.email ?? ''}${p.phone ? `, ${p.phone}` : ''}. Joined ${fmtDate(p.created_at)}.`} actions={client && <Link href={`/app/admin/people/${id}/view`} prefetch={false} className="btn btn-primary"><Eye className="h-4 w-4" /> View as client</Link>} />
      {p.suspended_at && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><b>Suspended {fmtDate(p.suspended_at)}.</b> {p.suspended_reason}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card title="About this account">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Role</dt><dd className="font-medium">{staffRoleOf(p) ? `Staff, ${staffRoleOf(p)}` : partner ? titleCase(partner.partner_type) : p.role === 'inspector' ? 'Inspector' : 'Client'}</dd></div>
              <div><dt className="text-xs text-muted">ID check</dt><dd><Badge status={p.identity_status} /></dd></div>
              {partner && <div><dt className="text-xs text-muted">Registration</dt><dd>{[partner.registration_body, partner.registration_number].filter(Boolean).join(' ') || 'None on file'} <Badge status={partner.status} /></dd></div>}
              {partner?.next_review_on && <div><dt className="text-xs text-muted">Next yearly check</dt><dd>{fmtDate(partner.next_review_on)}</dd></div>}
            </dl>
          </Card>
          <Card title="Projects">
            <ul className="space-y-2 text-sm">
              {(owned ?? []).map((x) => <li key={x.id}><Link href={`/app/projects/${x.id}`} className="font-medium text-navy hover:text-gold-600">{x.code}: {x.title}</Link> <span className="text-muted">owner</span></li>)}
              {((team ?? []) as unknown as { project_id: string; role: string; project: { code: string; title: string } | null }[]).map((x) => <li key={x.project_id}><Link href={`/app/projects/${x.project_id}`} className="font-medium text-navy hover:text-gold-600">{x.project?.code}: {x.project?.title}</Link> <span className="text-muted">{titleCase(x.role).toLowerCase()}</span></li>)}
              {!owned?.length && !team?.length && <li className="text-muted">None.</li>}
            </ul>
          </Card>
          {Boolean(log?.length) && <Card title="What they did recently"><ul className="space-y-2 text-sm">{(log ?? []).map((l) => <li key={l.id}>{l.summary}<span className="block text-xs text-muted">{fmtDateTime(l.created_at)}</span></li>)}</ul></Card>}
        </div>
        {manage ? (
          <div className="space-y-6">
            <Card title="Access">
              <form action={updateAccess} className="space-y-4">
                <input type="hidden" name="profile_id" value={id} />
                <Field label="Account type"><select name="role" className="input" defaultValue={p.role}><option value="customer">Client or professional</option><option value="inspector">Inspector</option><option value="ops">Staff</option><option value="admin">Admin</option></select></Field>
                <Field label="Staff role" hint="Only used when the account type is Staff."><select name="staff_role" className="input" defaultValue={p.staff_role ?? 'operations'}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}</select></Field>
                <SubmitButton>Save access</SubmitButton>
              </form>
            </Card>
            <Card title={p.suspended_at ? 'Restore account' : 'Suspend account'}>
              <form action={suspendAccount} className="space-y-3">
                <input type="hidden" name="profile_id" value={id} />
                {p.suspended_at ? <><input type="hidden" name="intent" value="lift" /><SubmitButton>Restore account</SubmitButton></> : <>
                  <p className="text-sm text-muted">They’re locked out of the portal until you restore them. Nothing is deleted.</p>
                  <Field label="Reason"><input name="reason" className="input" required maxLength={500} /></Field>
                  <SubmitButton className="btn btn-danger">Suspend account</SubmitButton>
                </>}
              </form>
            </Card>
          </div>
        ) : <p className="text-sm text-muted">{p.id === user.id ? 'You can’t change your own access. Ask another admin.' : 'Only an admin can change access.'}</p>}
      </div>
    </div>
  );
}
