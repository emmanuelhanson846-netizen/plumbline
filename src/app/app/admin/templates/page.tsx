import { requirePermission } from '@/lib/auth';
import { Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { TEMPLATES, loadTemplates } from '@/lib/admin/reminders';
import { saveTemplate } from '../manage-actions';

export const metadata = { title: 'Message templates' };

export default async function TemplatesPage() {
  const { supabase } = await requirePermission('settings');
  const saved = await loadTemplates(supabase);
  return (
    <div className="space-y-6">
      <PageHeader title="Message templates" subtitle="The wording used on the Reminders page for WhatsApp and email. Words in double brackets are filled in for you." />
      <div className="grid gap-6 lg:grid-cols-2">
        {Object.entries(TEMPLATES).map(([key, t]) => (
          <Card key={key} title={t.name}>
            <form action={saveTemplate} className="space-y-4">
              <input type="hidden" name="key" value={key} />
              <Field label="Email subject"><input name="subject" className="input" defaultValue={saved[key].subject} maxLength={160} /></Field>
              <Field label="Message" hint={`You can use ${t.fields.map((f) => `{{${f}}}`).join(', ')}`}><textarea name="body" rows={5} className="input" defaultValue={saved[key].body} required maxLength={2000} /></Field>
              <SubmitButton>Save message</SubmitButton>
            </form>
          </Card>
        ))}
      </div>
    </div>
  );
}
