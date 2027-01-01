import { requirePermission } from '@/lib/auth';
import { Badge, Card, Field, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate } from '@/lib/format';
import { addDeclaration } from '../manage-actions';

export const metadata = { title: 'Independence register' };
interface Decl { id: string; contractor_name: string; has_link: boolean; detail: string | null; created_at: string; partner: { full_name: string } | null; project: { code: string } | null }
interface Visit { id: string; scheduled_for: string; conflict_declared: boolean; conflict_declared_at: string | null; status: string; inspector: { full_name: string | null } | null; project: { code: string; contractor_name: string | null } | null }

export default async function IndependencePage() {
  const { supabase } = await requirePermission('professionals');
  const [{ data: d }, { data: v }, { data: partners }, { data: projects }] = await Promise.all([
    supabase.from('independence_declarations').select('id, contractor_name, has_link, detail, created_at, partner:partners(full_name), project:projects(code)').order('created_at', { ascending: false }),
    supabase.from('inspection_visits').select('id, scheduled_for, conflict_declared, conflict_declared_at, status, inspector:profiles!inspection_visits_inspector_id_fkey(full_name), project:projects(code, contractor_name)').neq('status', 'cancelled').order('scheduled_for', { ascending: false }).limit(100),
    supabase.from('partners').select('id, full_name').in('status', ['verified', 'pending']).order('full_name'),
    supabase.from('projects').select('id, code, title, contractor_name').order('code'),
  ]);
  const decls = (d ?? []) as unknown as Decl[];
  const visits = (v ?? []) as unknown as Visit[];
  const contractors = [...new Set((projects ?? []).map((p) => p.contractor_name).filter(Boolean))] as string[];
  const missing = visits.filter((x) => !x.conflict_declared && x.status !== 'scheduled');
  return (
    <div className="space-y-6">
      <PageHeader title="Independence register" subtitle="Who has said they have no tie to which contractor, and who does have one. A recorded link blocks that person from the contractor’s sites." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Links on record" value={decls.filter((x) => x.has_link).length} tone="red" />
        <StatCard label="Visits with a declaration" value={visits.filter((x) => x.conflict_declared).length} tone="green" />
        <StatCard label="Started without one" value={missing.length} tone="orange" />
      </div>
      <Card title="Record a declaration">
        <form action={addDeclaration} className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Professional"><select name="partner_id" className="input" required defaultValue=""><option value="" disabled>Choose</option>{(partners ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></Field>
          <Field label="Contractor"><input name="contractor_name" list="contractors" className="input" required /></Field>
          <datalist id="contractors">{contractors.map((c) => <option key={c} value={c} />)}</datalist>
          <Field label="Project (optional)"><select name="project_id" className="input"><option value="">Any project</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.code}: {p.title}</option>)}</select></Field>
          <Field label="Is there a link?"><select name="has_link" className="input" required defaultValue=""><option value="" disabled>Choose</option><option value="no">No family, business or money link</option><option value="yes">Yes, there is a link</option></select></Field>
          <Field label="Details, if there is one"><input name="detail" className="input" maxLength={1000} /></Field>
          <div><SubmitButton>Save declaration</SubmitButton></div>
        </form>
      </Card>
      <Card title="Register" bodyClassName="overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Professional</th><th>Contractor</th><th>Project</th><th>Recorded</th><th>Declaration</th></tr></thead>
          <tbody>{decls.map((x) => <tr key={x.id}><td className="font-medium">{x.partner?.full_name}</td><td>{x.contractor_name}</td><td>{x.project?.code ?? 'Any'}</td><td className="whitespace-nowrap">{fmtDate(x.created_at)}</td><td><Badge tone={x.has_link ? 'red' : 'green'}>{x.has_link ? 'Has a link' : 'No link'}</Badge>{x.detail && <p className="mt-1 max-w-sm text-xs text-muted">{x.detail}</p>}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card title="Declarations made before visits" bodyClassName="overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Visit</th><th>Inspector</th><th>Project</th><th>Contractor</th><th>Declared</th></tr></thead>
          <tbody>{visits.map((x) => <tr key={x.id}><td className="whitespace-nowrap">{fmtDate(x.scheduled_for)}</td><td>{x.inspector?.full_name}</td><td>{x.project?.code}</td><td>{x.project?.contractor_name ?? 'None named'}</td><td>{x.conflict_declared ? <Badge tone="green">{fmtDate(x.conflict_declared_at)}</Badge> : x.status === 'scheduled' ? <span className="text-xs text-muted">Asked when the visit starts</span> : <Badge tone="red">Missing</Badge>}</td></tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}
