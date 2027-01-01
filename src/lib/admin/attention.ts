import 'server-only';
import { cache } from 'react';
import { getSession } from '@/lib/auth';
import { can, type Permission } from '@/lib/permissions';
import { naira, titleCase } from '@/lib/format';
import { flaggedEvidence } from './evidence';
import { staffThreads } from './threads';
import { preferredSlot } from '@/lib/consultations';
import { floatSummary } from '@/lib/wages';

export interface ActionItem { key: string; group: string; title: string; detail: string; href: string; at: string; urgent: boolean }

const DAY = 86_400_000;

/** Everything waiting on this staff member, most pressing first. Only what their job covers. */
export const needsAction = cache(async (): Promise<ActionItem[]> => {
  const { supabase, profile } = await getSession();
  if (!profile) return [];
  const on = (p: Permission) => can(profile, p);
  const today = new Date().toISOString().slice(0, 10);
  const now = Date.now();
  const none = Promise.resolve({ data: [] as unknown[] });
  const list = <T,>(r: { data: unknown }) => (r.data ?? []) as T[];

  const [reports, lateVisits, defects, safety, evidence, partners, requests, ids, leads, complaints, threads, invoices, withdrawals, refunds, equipment, failedPay, floats, wages] = await Promise.all([
    on('review') ? supabase.from('inspection_reports').select('id, submitted_at, rating, project:projects(code, title)').eq('status', 'submitted').is('released_at', null) : none,
    on('schedule') ? supabase.from('inspection_visits').select('id, scheduled_for, project:projects(code), inspector:profiles!inspection_visits_inspector_id_fkey(full_name)').in('status', ['scheduled', 'in_progress']).lt('scheduled_for', new Date(now - DAY).toISOString()) : none,
    on('review') ? supabase.from('defects').select('id, title, created_at, project:projects(code)').eq('status', 'open').eq('severity', 'urgent') : none,
    on('review') ? supabase.from('safety_observations').select('id, title, observed_at, project:projects(code)').eq('status', 'open').eq('level', 'high') : none,
    on('review') ? flaggedEvidence(supabase) : { total: 0, flagged: [] },
    on('professionals') ? supabase.from('partners').select('id, full_name, partner_type, status, suspended_at, next_review_on, created_at') : none,
    on('professionals') ? supabase.from('professional_requests').select('id, partner_name, created_at, project:projects(code)').eq('status', 'requested') : none,
    on('professionals') ? supabase.from('identity_checks').select('id, created_at, reason, person:profiles!identity_checks_profile_id_fkey(full_name)').eq('outcome', 'review').is('reviewed_at', null) : none,
    on('clients') ? supabase.from('leads').select('*').eq('status', 'new') : none,
    on('clients') || on('finance') || on('review') ? supabase.from('complaints').select('id, number, subject, priority, due_on, created_at, assigned_to').neq('status', 'resolved') : none,
    on('clients') ? staffThreads(supabase) : [],
    on('finance') ? supabase.from('invoices').select('id, number, amount_ngn, status, due_on, issued_on, project:projects(code)').in('status', ['sent', 'overdue']).lt('due_on', today) : none,
    on('finance') ? supabase.from('professional_withdrawals').select('id, amount_ngn, requested_at, partner:partners(full_name)').eq('status', 'processing') : none,
    on('finance') ? supabase.from('refunds').select('id, amount_ngn, created_at, invoice:invoices(number)').eq('status', 'requested') : none,
    on('projects') ? supabase.from('equipment').select('id, name, last_calibrated_on, status').neq('status', 'retired').not('last_calibrated_on', 'is', null) : none,
    on('finance') ? supabase.from('payments').select('id, reference, amount_ngn, created_at').eq('status', 'failed').gte('created_at', new Date(now - 7 * DAY).toISOString()) : none,
    on('projects') ? supabase.from('site_floats').select('id, project_id, funded_ngn, last_funded_at, project:projects(code)') : none,
    on('projects') ? supabase.from('worker_payments').select('project_id, amount_ngn, status') : none,
  ]);

  const out: ActionItem[] = [];
  const add = (key: string, group: string, title: string, detail: string, href: string, at: string | null, urgent = false) =>
    out.push({ key, group, title, detail, href, at: at ?? new Date().toISOString(), urgent });
  type P = { project: { code: string; title?: string } | null };

  for (const r of list<{ id: string; submitted_at: string; rating: string } & P>(reports))
    add(`report-${r.id}`, 'Reports', `Review the report for ${r.project?.title ?? r.project?.code}`, `Rated ${titleCase(r.rating).toLowerCase()}`, '/app/admin/review', r.submitted_at, ['major_issues', 'urgent'].includes(r.rating));
  for (const v of list<{ id: string; scheduled_for: string; inspector: { full_name: string } | null } & P>(lateVisits))
    add(`late-${v.id}`, 'Visits', `Report overdue on ${v.project?.code}`, `${v.inspector?.full_name ?? 'Inspector'} hasn’t submitted it`, '/app/admin/schedule', v.scheduled_for, true);
  for (const d of list<{ id: string; title: string; created_at: string } & P>(defects))
    add(`defect-${d.id}`, 'Defects', d.title, `Urgent defect on ${d.project?.code}`, '/app/admin/defects', d.created_at, true);
  for (const s of list<{ id: string; title: string; observed_at: string } & P>(safety))
    add(`safety-${s.id}`, 'Safety', s.title, `High risk on ${s.project?.code}`, '/app/admin/safety', s.observed_at, true);
  const openFlags = evidence.flagged.filter((m) => !m.review);
  if (openFlags.length) add(`evidence-${openFlags[0].id}`, 'Evidence', `${openFlags.length} flagged photo${openFlags.length > 1 ? 's' : ''} to check`, 'Away from site, wrong clock or late', '/app/admin/evidence', openFlags[0].uploaded_at);
  for (const p of list<{ id: string; full_name: string; partner_type: string; status: string; suspended_at: string | null; next_review_on: string | null; created_at: string }>(partners)) {
    if (p.suspended_at) continue;
    if (p.status === 'pending') add(`partner-${p.id}`, 'Professionals', `Check ${p.full_name}’s application`, titleCase(p.partner_type), '/app/admin/partners', p.created_at);
    else if (p.status === 'verified' && p.next_review_on && p.next_review_on <= today) add(`recheck-${p.id}`, 'Professionals', `Yearly check due for ${p.full_name}`, titleCase(p.partner_type), '/app/admin/partners', p.next_review_on, true);
  }
  for (const r of list<{ id: string; partner_name: string; created_at: string } & P>(requests))
    add(`request-${r.id}`, 'Requests', `Confirm ${r.partner_name} for ${r.project?.code}`, 'A client is waiting', '/app/admin/requests', r.created_at);
  for (const c of list<{ id: string; created_at: string; reason: string | null; person: { full_name: string } | null }>(ids))
    add(`id-${c.id}`, 'ID checks', `Decide ${c.person?.full_name ?? 'a person'}’s ID check`, c.reason ?? 'Needs a person to decide', '/app/admin/identity', c.created_at, true);
  for (const l of list<{ id: string; full_name: string; created_at: string; preferred_date: string | null; preferred_time: string | null; project_location: string | null }>(leads)) {
    const slot = preferredSlot(l);
    add(`lead-${l.id}`, 'Consultations', `${l.full_name} booked a consultation`, slot ? `Wants ${slot}` : l.project_location ?? 'Any time suits', `/app/admin/leads#${l.id}`, l.created_at, Boolean(l.preferred_date && l.preferred_date <= today));
  }
  for (const c of list<{ id: string; number: string; subject: string; priority: string; due_on: string | null; created_at: string; assigned_to: string | null }>(complaints)) {
    if (!on('clients') && c.assigned_to !== profile.id) continue;
    add(`complaint-${c.id}`, 'Complaints', c.subject, `${c.number}${c.assigned_to ? '' : ', not assigned yet'}`, `/app/admin/complaints/${c.id}`, c.created_at, c.priority === 'high' || Boolean(c.due_on && c.due_on < today));
  }
  for (const t of threads.filter((x) => x.waiting && x.kind !== 'legal'))
    add(`msg-${t.id}`, 'Messages', `${t.project?.customer?.full_name ?? 'A client'} is waiting for a reply`, `${t.project?.code}, ${t.title}`, `/app/admin/messages?t=${t.id}`, t.lastAt, t.hours >= 24);
  for (const i of list<{ id: string; number: string; amount_ngn: number; due_on: string } & P>(invoices))
    add(`inv-${i.id}`, 'Invoices', `${i.number} is past its due date`, `${naira(i.amount_ngn)} on ${i.project?.code}`, '/app/admin/invoices', i.due_on, true);
  for (const w of list<{ id: string; amount_ngn: number; requested_at: string; partner: { full_name: string } | null }>(withdrawals))
    add(`wd-${w.id}`, 'Payouts', `Pay ${w.partner?.full_name ?? 'a professional'} ${naira(w.amount_ngn)}`, 'Withdrawal requested', '/app/admin/payouts', w.requested_at);
  for (const r of list<{ id: string; amount_ngn: number; created_at: string; invoice: { number: string } | null }>(refunds))
    add(`refund-${r.id}`, 'Refunds', `Refund ${naira(r.amount_ngn)} on ${r.invoice?.number}`, 'Waiting to be sent', '/app/admin/invoices', r.created_at);
  for (const p of list<{ id: string; reference: string; amount_ngn: number; created_at: string }>(failedPay))
    add(`pay-${p.id}`, 'Payments', `Online payment of ${naira(p.amount_ngn)} failed`, p.reference, '/app/admin/invoices', p.created_at);
  for (const e of list<{ id: string; name: string; last_calibrated_on: string }>(equipment)) {
    const due = new Date(e.last_calibrated_on).getTime() + 365 * DAY;
    if (due < now) add(`eq-${e.id}`, 'Equipment', `Calibrate the ${e.name.toLowerCase()}`, 'More than a year since the last calibration', '/app/admin/equipment', new Date(due).toISOString());
  }
  const paidOut = list<{ project_id: string; amount_ngn: number; status: string }>(wages);
  for (const f of list<{ id: string; project_id: string; funded_ngn: number; last_funded_at: string | null } & P>(floats)) {
    const s = floatSummary(f, paidOut.filter((p) => p.project_id === f.project_id));
    if (s.low) add(`float-${f.id}`, 'Site wages', `Wages money is running low on ${f.project?.code}`, `${naira(s.left)} left of ${naira(s.released)}`, '/app/admin/wages', f.last_funded_at);
  }
  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.at.localeCompare(b.at));
});
