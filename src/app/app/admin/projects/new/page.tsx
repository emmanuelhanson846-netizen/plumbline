import { requirePermission } from '@/lib/auth';
import { Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { getContent } from '@/lib/content';
import { createProject } from '../../actions';

export default async function NewProjectPage() {
  const { supabase } = await requirePermission('projects');
  const { data: staff } = await supabase.from('profiles').select('id, full_name').in('role', ['ops', 'admin']).order('full_name');

  const stages = (await getContent('checklists')).stages.map((s) => s.name);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="New project" subtitle="The owner must already have a Plumbline account (they sign up on the website)." />
      <form action={createProject} className="space-y-6">
        <Card title="Owner and service">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner’s account email">
              <input name="customer_email" type="email" className="input" required />
            </Field>
            <Field label="Service">
              <select name="service" className="input" defaultValue="milestone_plan">
                <option value="single_visit">Single verification visit</option>
                <option value="milestone_plan">Milestone inspection plan</option>
                <option value="land_check">Land and title check</option>
                <option value="managed">Managed construction</option>
              </select>
            </Field>
            <Field label="Project title">
              <input name="title" className="input" placeholder="4-bedroom duplex, Ewet Housing" required />
            </Field>
            <Field label="Project manager">
              <select name="project_manager_id" className="input">
                <option value="">Plumbline operations</option>
                {((staff ?? []) as { id: string; full_name: string | null }[]).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
          </div>
        </Card>

        <Card title="Site">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Field label="Street address">
                <input name="address" className="input" placeholder="Plot 14, Road 3, Ewet Housing Estate" />
              </Field>
            </div>
            <Field label="City"><input name="city" className="input" defaultValue="Uyo" /></Field>
            <Field label="State"><input name="state" className="input" defaultValue="Akwa Ibom" /></Field>
            <Field label="Cover photo URL (optional)"><input name="cover_image_url" type="url" className="input" /></Field>
            <Field label="Site latitude" hint="Drop a pin in Google Maps and copy the numbers. Used to flag photos taken off site.">
              <input name="latitude" inputMode="decimal" className="input" placeholder="5.0377" />
            </Field>
            <Field label="Site longitude">
              <input name="longitude" inputMode="decimal" className="input" placeholder="7.9128" />
            </Field>
          </div>
        </Card>

        <Card title="Money, dates and contractor">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Construction budget (₦)" hint="The owner’s build budget, paid to the contractor directly.">
              <input name="budget_ngn" inputMode="numeric" className="input" />
            </Field>
            <Field label="Plumbline fee (₦)" hint="Agreed fee for our services.">
              <input name="fee_ngn" inputMode="numeric" className="input" />
            </Field>
            <div />
            <Field label="Start date"><input name="start_date" type="date" className="input" /></Field>
            <Field label="Target completion"><input name="target_completion" type="date" className="input" /></Field>
            <div />
            <Field label="Contractor name"><input name="contractor_name" className="input" /></Field>
            <Field label="Contractor phone"><input name="contractor_phone" className="input" /></Field>
          </div>
          <label className="mt-5 flex items-start gap-3 rounded-xl bg-ivory p-4 text-sm">
            <input type="checkbox" name="add_stages" defaultChecked className="mt-1 h-4 w-4 accent-navy" />
            <span>
              Add the standard stages, spread between the start and target dates:
              <span className="mt-1 block text-xs text-muted">{stages.join(' → ')}</span>
            </span>
          </label>
        </Card>

        <SubmitButton pendingText="Creating…">Create project</SubmitButton>
      </form>
    </div>
  );
}
