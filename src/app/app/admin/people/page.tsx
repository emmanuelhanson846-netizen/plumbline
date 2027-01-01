import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { fmtDate, titleCase } from '@/lib/format';
import { PERMISSION_LABEL, STAFF_ROLES, can, staffRoleOf, type Permission } from '@/lib/permissions';

export const metadata = { title: 'People and roles' };
interface Row { id: string; full_name: string | null; email: string | null; phone: string | null; role: string; staff_role: string | null; suspended_at: string | null; identity_status: string; avatar_url: string | null; created_at: string; partners: { partner_type: string }[] }
const KINDS = { all: 'Everyone', client: 'Clients', professional: 'Professionals', staff: 'Staff', suspended: 'Suspended' } as const;
const kindOf = (p: Row) => (staffRoleOf(p) ? 'staff' : p.role === 'inspector' || p.partners.length ? 'professional' : 'client');

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ kind?: string; q?: string }> }) {
  const { supabase } = await requirePermission('people', 'clients');
  const { kind: k = 'all', q = '' } = await searchParams;
  const { data } = await supabase.from('profiles').select('id, full_name, email, phone, role, staff_role, suspended_at, identity_status, avatar_url, created_at, partners(partner_type)').order('full_name').limit(1000);
  const all = (data ?? []) as unknown as Row[];
  const match = (p: Row, kind: string) => kind === 'all' || (kind === 'suspended' ? Boolean(p.suspended_at) : kindOf(p) === kind);
  const term = q.trim().toLowerCase();
  const rows = all.filter((p) => match(p, k) && (!term || [p.full_name, p.email, p.phone].some((v) => v?.toLowerCase().includes(term))));
  return (
    <div className="space-y-6">
      <PageHeader title="People and roles" subtitle="Every account. Open one to see their projects, change access or suspend them." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-2" aria-label="Filter people">{Object.entries(KINDS).map(([key, l]) => <Link key={key} href={`?kind=${key}`} aria-current={key === k ? 'page' : undefined} className={`btn btn-sm ${key === k ? 'btn-primary' : 'btn-outline'}`}>{l} {all.filter((p) => match(p, key)).length}</Link>)}</nav>
        <form className="flex gap-2"><input type="hidden" name="kind" value={k} /><input name="q" type="search" defaultValue={q} className="input py-1.5 text-sm" placeholder="Name, email or phone" aria-label="Search people" /><button className="btn btn-outline btn-sm">Find</button></form>
      </div>
      <Card bodyClassName="p-0">
        {rows.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>ID check</th><th>Joined</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/app/admin/people/${p.id}`} className="flex items-center gap-3 font-medium text-navy hover:text-gold-600"><ProfileAvatar name={p.full_name ?? ''} profileId={p.id} url={p.avatar_url} className="h-9 w-9 rounded-full" textClassName="text-xs" />{p.full_name}</Link></td>
                  <td className="text-xs">{p.email}<br />{p.phone}</td>
                  <td>{staffRoleOf(p) ? <>Staff, {staffRoleOf(p)}</> : p.partners[0] ? titleCase(p.partners[0].partner_type) : p.role === 'inspector' ? 'Inspector' : 'Client'}{p.suspended_at && <span className="ml-2"><Badge tone="red">Suspended</Badge></span>}</td>
                  <td><Badge status={p.identity_status} /></td>
                  <td className="whitespace-nowrap">{fmtDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <div className="p-5"><Empty title="Nobody matches" /></div>}
      </Card>
      <Card title="What each staff role can do" bodyClassName="overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Job</th>{['admin', ...STAFF_ROLES].map((r) => <th key={r} className="text-center">{titleCase(r)}</th>)}</tr></thead>
          <tbody>{(Object.entries(PERMISSION_LABEL) as [Permission, string][]).map(([perm, label]) => <tr key={perm}><td>{label}</td>{['admin', ...STAFF_ROLES].map((r) => { const yes = can(r === 'admin' ? { role: 'admin' } : { role: 'ops', staff_role: r }, perm); return <td key={r} className={`text-center ${yes ? 'font-bold text-emerald-700' : 'text-muted'}`}>{yes ? 'Yes' : 'No'}</td>; })}</tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}
