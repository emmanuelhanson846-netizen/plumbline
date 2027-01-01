import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { titleCase } from '@/lib/format';
import type { Milestone, Project } from '@/lib/types';
import { removeTeamMember, saveStage, updateProject } from '../../manage-actions';

export const metadata = { title: 'Edit project' };
const SERVICES: [string, string][] = [['single_visit', 'Single verification visit'], ['milestone_plan', 'Milestone inspection plan'], ['land_check', 'Land and title check'], ['managed', 'Managed construction']];

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requirePermission('projects');
  const [{ data }, { data: stageRows }, { data: staff }, { data: teamRows }] = await Promise.all([
    supabase.from('projects').select('*').eq('id', id).maybeSingle(),
    supabase.from('milestones').select('*').eq('project_id', id).order('sort_order'),
    supabase.from('profiles').select('id, full_name').in('role', ['ops', 'admin']).order('full_name'),
    supabase.from('project_team').select('profile_id, role, person:profiles!project_team_profile_id_fkey(full_name)').eq('project_id', id),
  ]);
  if (!data) notFound();
  const p = data as Project;
  const stages = (stageRows ?? []) as Milestone[];
  const team = (teamRows ?? []) as unknown as { profile_id: string; role: string; person: { full_name: string | null } | null }[];

  return (
    <div className="space-y-6">
      <PageHeader title={`Edit ${p.code}`} subtitle={p.title} actions={<Link href={`/app/projects/${id}`} className="btn btn-outline">Open project</Link>} />
      <form action={updateProject} className="space-y-6">
        <input type="hidden" name="project_id" value={id} />
        <Card title="Details">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2"><Field label="Title"><input name="title" className="input" defaultValue={p.title} required /></Field></div>
            <Field label="Status"><select name="status" className="input" defaultValue={p.status}>{['active', 'on_hold', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></Field>
            <Field label="Service"><select name="service" className="input" defaultValue={p.service}>{SERVICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Project manager">
              <select name="project_manager_id" className="input" defaultValue={p.project_manager_id ?? ''}>
                <option value="">Not assigned</option>
                {(staff ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
            <div />
            <div className="sm:col-span-3"><Field label="Street address"><input name="address" className="input" defaultValue={p.address ?? ''} /></Field></div>
            <Field label="City"><input name="city" className="input" defaultValue={p.city} /></Field>
            <Field label="State"><input name="state" className="input" defaultValue={p.state} /></Field>
            <div />
            <Field label="Site latitude" hint="Needed for the map and to flag photos taken away from the site."><input name="latitude" inputMode="decimal" className="input" defaultValue={p.latitude ?? ''} /></Field>
            <Field label="Site longitude"><input name="longitude" inputMode="decimal" className="input" defaultValue={p.longitude ?? ''} /></Field>
          </div>
        </Card>
        <Card title="Money, dates and contractor">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Construction budget (₦)"><input name="budget_ngn" inputMode="numeric" className="input" defaultValue={p.budget_ngn ?? ''} /></Field>
            <Field label="Plumbline fee (₦)"><input name="fee_ngn" inputMode="numeric" className="input" defaultValue={p.fee_ngn ?? ''} /></Field>
            <div />
            <Field label="Start date"><input name="start_date" type="date" className="input" defaultValue={p.start_date ?? ''} /></Field>
            <Field label="Target completion"><input name="target_completion" type="date" className="input" defaultValue={p.target_completion ?? ''} /></Field>
            <div />
            <Field label="Contractor name" hint="Checked against the independence register when you plan a visit."><input name="contractor_name" className="input" defaultValue={p.contractor_name ?? ''} /></Field>
            <Field label="Contractor phone"><input name="contractor_phone" className="input" defaultValue={p.contractor_phone ?? ''} /></Field>
          </div>
        </Card>
        <SubmitButton>Save project</SubmitButton>
      </form>

      <Card title="Stages" bodyClassName="divide-y divide-line">
        {[...stages, null].map((m) => (
          <form key={m?.id ?? 'new'} action={saveStage} className="grid grid-cols-2 items-end gap-3 px-5 py-4 lg:grid-cols-[4rem_1.6fr_1fr_5rem_1fr_1fr_auto]">
            <input type="hidden" name="project_id" value={id} />
            {m && <input type="hidden" name="stage_id" value={m.id} />}
            <Field label="Order"><input name="sort_order" type="number" className="input py-1.5" defaultValue={m?.sort_order ?? stages.length + 1} /></Field>
            <Field label={m ? 'Stage' : 'Add a stage'}><input name="name" className="input py-1.5" defaultValue={m?.name ?? ''} required /></Field>
            <Field label="Status"><select name="status" className="input py-1.5" defaultValue={m?.status ?? 'not_started'}>{['not_started', 'in_progress', 'completed', 'delayed'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></Field>
            <Field label="Done %"><input name="progress" type="number" min={0} max={100} className="input py-1.5" defaultValue={m?.progress ?? 0} /></Field>
            <Field label="Starts"><input name="start_date" type="date" className="input py-1.5" defaultValue={m?.start_date ?? ''} /></Field>
            <Field label="Ends"><input name="end_date" type="date" className="input py-1.5" defaultValue={m?.end_date ?? ''} /></Field>
            <div className="flex gap-2">
              <SubmitButton name="intent" value="save" className="btn btn-outline btn-sm" pendingText="…">{m ? 'Save' : 'Add'}</SubmitButton>
              {m && <SubmitButton name="intent" value="delete" className="btn btn-outline btn-sm" pendingText="…">Remove</SubmitButton>}
            </div>
          </form>
        ))}
      </Card>

      <Card title="Professionals on this project">
        {team.length ? (
          <ul className="divide-y divide-line">
            {team.map((t) => (
              <li key={t.profile_id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="text-sm"><b>{t.person?.full_name}</b> <span className="text-muted">{titleCase(t.role)}</span></span>
                <form action={removeTeamMember}>
                  <input type="hidden" name="project_id" value={id} /><input type="hidden" name="profile_id" value={t.profile_id} /><input type="hidden" name="name" value={t.person?.full_name ?? ''} />
                  <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Remove</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">Nobody yet. Professionals join when you confirm a <Link href="/app/admin/requests" className="font-semibold text-gold-600">client request</Link>.</p>}
      </Card>
    </div>
  );
}
