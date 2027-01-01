import { requirePermission } from '@/lib/auth';
import { Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { getContent } from '@/lib/content';
import { saveChecklists } from '../manage-actions';

export const metadata = { title: 'Stage checklists' };

export default async function ChecklistsPage() {
  await requirePermission('settings');
  const t = await getContent('checklists');
  return (
    <div className="space-y-6">
      <PageHeader title="Stage checklists" subtitle="What inspectors check at each stage, and the standard stages for a new project. Reports already started keep the checklist they began with." />
      <form action={saveChecklists} className="space-y-6">
        <div className="grid gap-5 lg:grid-cols-2">
          {[...t.stages, { name: '', items: [] }].map((s, i) => (
            <Card key={i} title={s.name ? `${i + 1}. ${s.name}` : 'Add a stage'}>
              <div className="space-y-3">
                <Field label="Stage name"><input name="stage_name" className="input" defaultValue={s.name} maxLength={80} /></Field>
                <Field label="Checks, one per line"><textarea name="stage_items" rows={7} className="input text-sm" defaultValue={s.items.join('\n')} /></Field>
              </div>
            </Card>
          ))}
        </div>
        <Card title="Checked at every stage"><Field label="Checks, one per line"><textarea name="general" rows={6} className="input text-sm" defaultValue={t.general.join('\n')} required /></Field></Card>
        <p className="text-sm text-muted">To remove a stage, empty its name. Have a registered builder or engineer approve changes before you save.</p>
        <SubmitButton>Save checklists</SubmitButton>
      </form>
    </div>
  );
}
