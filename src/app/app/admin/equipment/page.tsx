import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, Field, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, titleCase } from '@/lib/format';
import { addEquipment, updateEquipment } from '../actions';

interface Eq {
  id: string;
  name: string;
  category: string | null;
  serial_no: string | null;
  status: string;
  assigned_to: string | null;
  project_id: string | null;
  last_calibrated_on: string | null;
  notes: string | null;
  holder: { full_name: string | null } | null;
  project: { title: string } | null;
}

export default async function EquipmentPage() {
  const { supabase } = await requirePermission('projects');
  const [{ data }, { data: people }, { data: projects }] = await Promise.all([
    supabase.from('equipment').select('*, holder:profiles!equipment_assigned_to_fkey(full_name), project:projects(title)').order('name'),
    supabase.from('profiles').select('id, full_name').in('role', ['inspector', 'ops', 'admin']).order('full_name'),
    supabase.from('projects').select('id, title').eq('status', 'active').order('title'),
  ]);
  const items = (data ?? []) as unknown as Eq[];
  const staffList = (people ?? []) as { id: string; full_name: string | null }[];
  const projectList = (projects ?? []) as { id: string; title: string }[];
  const calibrationDue = items.filter((e) => {
    if (!e.last_calibrated_on) return false;
    const due = new Date(e.last_calibrated_on);
    due.setFullYear(due.getFullYear() + 1);
    return due.getTime() < Date.now();
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Equipment" subtitle="Inspection tools: who has them, where, and when they were last calibrated." />
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Total items" value={items.length} tone="navy" />
        <StatCard label="Available" value={items.filter((e) => e.status === 'available').length} tone="green" />
        <StatCard label="In use" value={items.filter((e) => e.status === 'in_use').length} tone="blue" />
        <StatCard label="Needs attention" value={items.filter((e) => e.status === 'maintenance').length + calibrationDue.length} sub="Maintenance or calibration over a year old" tone="orange" />
      </div>

      <Card title="Register" bodyClassName="p-0">
        {items.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Item</th><th>Serial</th><th>Status</th><th>With</th><th>Calibrated</th><th>Change</th></tr></thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <p className="font-medium">{e.name}</p>
                      <p className="text-xs text-muted">{e.category ?? ''}</p>
                    </td>
                    <td className="font-mono text-xs">{e.serial_no ?? '—'}</td>
                    <td><Badge status={e.status} /></td>
                    <td className="text-sm">{e.holder?.full_name ?? '—'}{e.project ? <span className="block text-xs text-muted">{e.project.title}</span> : null}</td>
                    <td className={`whitespace-nowrap ${calibrationDue.includes(e) ? 'font-semibold text-orange-600' : ''}`}>{fmtDate(e.last_calibrated_on)}{e.last_calibrated_on && <span className="block text-xs font-normal text-muted">Due {fmtDate(new Date(new Date(e.last_calibrated_on).getTime() + 365 * 86_400_000).toISOString())}</span>}</td>
                    <td>
                      <form action={updateEquipment} className="flex flex-wrap gap-1.5">
                        <input type="hidden" name="equipment_id" value={e.id} />
                        <select name="status" defaultValue={e.status} className="input py-1 text-xs">
                          {['available', 'in_use', 'maintenance', 'retired'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                        </select>
                        <select name="assigned_to" defaultValue={e.assigned_to ?? ''} className="input py-1 text-xs">
                          <option value="">No one</option>
                          {staffList.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                        </select>
                        <select name="project_id" defaultValue={e.project_id ?? ''} className="input py-1 text-xs">
                          <option value="">No project</option>
                          {projectList.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                        </select>
                        <input name="last_calibrated_on" type="date" aria-label="New calibration date" title="New calibration date" className="input w-auto py-1 text-xs" />
                        <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Save</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No equipment registered" /></div>
        )}
      </Card>

      <Card title="Add equipment">
        <form action={addEquipment} className="grid gap-4 sm:grid-cols-4">
          <Field label="Name"><input name="name" className="input" placeholder="Laser level" required /></Field>
          <Field label="Category"><input name="category" className="input" placeholder="Measuring" /></Field>
          <Field label="Serial number"><input name="serial_no" className="input" /></Field>
          <Field label="Last calibrated"><input name="last_calibrated_on" type="date" className="input" /></Field>
          <div className="sm:col-span-3"><Field label="Notes"><input name="notes" className="input" /></Field></div>
          <div className="flex items-end"><SubmitButton>Add</SubmitButton></div>
        </form>
      </Card>
    </div>
  );
}
