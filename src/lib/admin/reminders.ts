import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fmtDate, fmtTime, naira } from '@/lib/format';

/** Built-in wording. Staff can change it on /app/admin/templates; {{words}} are filled in. */
export const TEMPLATES: Record<string, { name: string; fields: string[]; subject: string; body: string }> = {
  visit_tomorrow_inspector: { name: 'Visit coming up (to the inspector)', fields: ['name', 'project', 'when', 'address'], subject: 'Your visit to {{project}}', body: 'Hello {{name}}, a reminder of your inspection at {{project}} on {{when}}. Address: {{address}}. Please declare any link to the contractor before you start.' },
  visit_tomorrow_owner: { name: 'Visit coming up (to the owner)', fields: ['name', 'project', 'when', 'inspector'], subject: 'Inspection of {{project}}', body: 'Hello {{name}}, {{inspector}} will inspect {{project}} on {{when}}. You can follow the photos live in your Plumbline portal.' },
  report_overdue: { name: 'Report overdue (to the inspector)', fields: ['name', 'project', 'when'], subject: 'Report overdue: {{project}}', body: 'Hello {{name}}, we haven’t received your report for the {{project}} visit on {{when}}. Please submit it today, or tell us what is holding it up.' },
  invoice_due: { name: 'Invoice due soon (to the owner)', fields: ['name', 'invoice', 'amount', 'due'], subject: 'Invoice {{invoice}} is due on {{due}}', body: 'Hello {{name}}, invoice {{invoice}} for {{amount}} is due on {{due}}. You can pay it in your Plumbline portal.' },
  invoice_overdue: { name: 'Invoice overdue (to the owner)', fields: ['name', 'invoice', 'amount', 'due'], subject: 'Invoice {{invoice}} is overdue', body: 'Hello {{name}}, invoice {{invoice}} for {{amount}} was due on {{due}} and we haven’t received it yet. Please pay it in your Plumbline portal, or reply if something is wrong.' },
  yearly_check: { name: 'Yearly check (to the professional)', fields: ['name', 'due'], subject: 'Your yearly Plumbline check', body: 'Hello {{name}}, your yearly verification is due on {{due}}. Please send us your current practising licence or registration certificate.' },
};

export interface Template { key: string; subject: string; body: string }

export async function loadTemplates(supabase: SupabaseClient): Promise<Record<string, Template>> {
  const { data } = await supabase.from('message_templates').select('key, subject, body');
  const saved = new Map(((data ?? []) as Template[]).map((t) => [t.key, t]));
  return Object.fromEntries(Object.entries(TEMPLATES).map(([key, d]) => [key, { key, subject: saved.get(key)?.subject ?? d.subject, body: saved.get(key)?.body ?? d.body }]));
}

const fill = (text: string, v: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k] ?? '');

export interface Reminder { key: string; kind: string; to: string; phone: string | null; email: string | null; subject: string; body: string; at: string; sentAt: string | null }
interface Person { full_name: string | null; phone: string | null; email: string | null }

/**
 * Works out who should hear what today. The list builds itself from visits, invoices and yearly
 * checks; a person still presses send, because no email or WhatsApp service is connected yet.
 */
export async function dueReminders(supabase: SupabaseClient): Promise<Reminder[]> {
  const DAY = 86_400_000;
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const today = iso(now).slice(0, 10);
  const person = 'full_name, phone, email';
  const [{ data: visits }, { data: invoices }, { data: partners }, { data: log }, tpl] = await Promise.all([
    supabase.from('inspection_visits').select(`id, scheduled_for, status, inspector:profiles!inspection_visits_inspector_id_fkey(${person}), project:projects(title, address, city, customer:profiles!projects_customer_id_fkey(${person}))`).in('status', ['scheduled', 'in_progress']).lt('scheduled_for', iso(now + 2 * DAY)),
    supabase.from('invoices').select(`id, number, amount_ngn, due_on, project:projects(customer:profiles!projects_customer_id_fkey(${person}))`).in('status', ['sent', 'overdue']).lte('due_on', iso(now + 3 * DAY).slice(0, 10)),
    supabase.from('partners').select('id, full_name, phone, email, next_review_on').eq('status', 'verified').is('suspended_at', null).lte('next_review_on', iso(now + 30 * DAY).slice(0, 10)),
    supabase.from('reminder_log').select('reminder_key, created_at'),
    loadTemplates(supabase),
  ]);
  const sent = new Map(((log ?? []) as { reminder_key: string; created_at: string }[]).map((l) => [l.reminder_key, l.created_at]));
  const out: Reminder[] = [];
  const add = (t: string, ref: string, who: Person | null, at: string, v: Record<string, string>) => {
    if (!who) return;
    const key = `${t}:${ref}`;
    const values = { name: who.full_name ?? 'there', ...v };
    out.push({ key, kind: TEMPLATES[t].name, to: who.full_name ?? '', phone: who.phone, email: who.email, subject: fill(tpl[t].subject, values), body: fill(tpl[t].body, values), at, sentAt: sent.get(key) ?? null });
  };

  for (const v of (visits ?? []) as unknown as { id: string; scheduled_for: string; inspector: Person | null; project: { title: string; address: string | null; city: string; customer: Person | null } | null }[]) {
    const t = new Date(v.scheduled_for).getTime();
    const when = `${fmtDate(v.scheduled_for)} at ${fmtTime(v.scheduled_for)}`;
    const project = v.project?.title ?? 'the site';
    const ref = `${v.id}:${v.scheduled_for.slice(0, 10)}`;
    if (t > now) {
      add('visit_tomorrow_inspector', ref, v.inspector, v.scheduled_for, { project, when, address: [v.project?.address, v.project?.city].filter(Boolean).join(', ') });
      add('visit_tomorrow_owner', ref, v.project?.customer ?? null, v.scheduled_for, { project, when, inspector: v.inspector?.full_name ?? 'An inspector' });
    } else if (t < now - DAY) add('report_overdue', ref, v.inspector, v.scheduled_for, { project, when });
  }
  for (const i of (invoices ?? []) as unknown as { id: string; number: string; amount_ngn: number; due_on: string; project: { customer: Person | null } | null }[])
    add(i.due_on < today ? 'invoice_overdue' : 'invoice_due', `${i.id}:${i.due_on}`, i.project?.customer ?? null, i.due_on, { invoice: i.number, amount: naira(i.amount_ngn), due: fmtDate(i.due_on) });
  for (const p of (partners ?? []) as (Person & { id: string; next_review_on: string })[])
    add('yearly_check', `${p.id}:${p.next_review_on}`, p, p.next_review_on, { due: fmtDate(p.next_review_on) });
  return out.sort((a, b) => Number(Boolean(a.sentAt)) - Number(Boolean(b.sentAt)) || a.at.localeCompare(b.at));
}
