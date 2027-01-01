import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Card, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { MaterialsTable, type MaterialRow } from '@/components/project/materials-table';
import { saveMaterial } from '../actions';

export default async function MaterialsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProject(id);
  const canEdit = isStaffRole(profile.role) || profile.role === 'inspector';
  const returnTo = `/app/projects/${id}/materials`;

  const { data } = await supabase.from('inventory_items').select('*').eq('project_id', id).order('material');
  const rows = (data ?? []) as MaterialRow[];

  return (
    <div className="space-y-6">
      <Card title="Materials check" bodyClassName="p-0">
        <p className="border-b border-line px-5 py-3 text-xs text-muted">
          Inspectors compare what was invoiced, what arrived on site and what has been used — the quickest way to spot
          materials paid for but never delivered.
        </p>
        {rows.length ? (
          <div className="overflow-x-auto"><MaterialsTable rows={rows} /></div>
        ) : (
          <div className="p-5"><Empty title="No materials checked yet" /></div>
        )}
      </Card>

      {canEdit && (
        <Card title="Record a materials check">
          <form action={saveMaterial} className="grid gap-4 sm:grid-cols-6">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="project_id" value={id} />
            <label className="block sm:col-span-2">
              <span className="field-label">Update existing or add new</span>
              <select name="item_id" className="input">
                <option value="">+ New material</option>
                {rows.map((r) => <option key={r.id} value={r.id}>{r.material}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="field-label">Material</span>
              <input name="material" className="input" placeholder="Cement 50kg bags" required />
            </label>
            <label className="block sm:col-span-2">
              <span className="field-label">Unit</span>
              <input name="unit" className="input" placeholder="bags, tons, pieces, trips" required />
            </label>
            <label className="block sm:col-span-2">
              <span className="field-label">Invoiced</span>
              <input name="qty_invoiced" inputMode="decimal" className="input" />
            </label>
            <label className="block sm:col-span-2">
              <span className="field-label">Delivered (counted)</span>
              <input name="qty_delivered" inputMode="decimal" className="input" />
            </label>
            <label className="block sm:col-span-2">
              <span className="field-label">Used</span>
              <input name="qty_used" inputMode="decimal" className="input" />
            </label>
            <label className="block sm:col-span-4">
              <span className="field-label">Notes</span>
              <input name="notes" className="input" placeholder="Brand, condition, where stored" />
            </label>
            <div className="flex items-end sm:col-span-2"><SubmitButton>Save check</SubmitButton></div>
          </form>
        </Card>
      )}
    </div>
  );
}
