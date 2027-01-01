import { Mail, MessageCircle } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { Card, Empty, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate } from '@/lib/format';
import { dueReminders, type Reminder } from '@/lib/admin/reminders';
import { markReminderSent } from '../manage-actions';

export const metadata = { title: 'Reminders' };

export default async function RemindersPage() {
  const { supabase } = await requirePermission('clients');
  const all = await dueReminders(supabase);
  const due = all.filter((r) => !r.sentAt), sent = all.filter((r) => r.sentAt);
  const row = (r: Reminder) => (
    <li key={r.key} className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_auto]">
      <div className="text-sm">
        <p className="font-semibold">{r.to} <span className="font-normal text-muted">{r.kind}</span></p>
        <p className="mt-1 max-w-2xl">{r.body}</p>
        {r.sentAt && <p className="mt-1 text-xs text-muted">Sent {fmtDate(r.sentAt)}</p>}
      </div>
      {!r.sentAt && (
        <div className="flex flex-wrap items-start gap-2">
          {r.phone && <a href={`https://wa.me/${r.phone.replace(/\D/g, '')}?text=${encodeURIComponent(r.body)}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
          {r.email && <a href={`mailto:${r.email}?subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.body)}`} className="btn btn-outline btn-sm"><Mail className="h-4 w-4" /> Email</a>}
          <form action={markReminderSent}><input type="hidden" name="key" value={r.key} /><SubmitButton className="btn btn-outline btn-sm" pendingText="…">Mark as sent</SubmitButton></form>
        </div>
      )}
    </li>
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Reminders" subtitle="The list builds itself from visits, late reports, invoices and yearly checks. Each button opens WhatsApp or your email with the message written; you press send." />
      <Card title={`To send: ${due.length}`} bodyClassName="p-0">{due.length ? <ul className="divide-y divide-line">{due.map(row)}</ul> : <div className="p-5"><Empty title="Nothing to send today" /></div>}</Card>
      {sent.length > 0 && <Card title="Already sent" bodyClassName="p-0"><ul className="divide-y divide-line">{sent.map(row)}</ul></Card>}
    </div>
  );
}
