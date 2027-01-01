'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireStaff, staffAction } from '@/lib/auth';
import { back, num, optStr, str } from '@/lib/actions';
import { audit } from '@/lib/audit';
import { naira } from '@/lib/format';
import { STAFF_ROLES } from '@/lib/permissions';
import { TEMPLATES } from '@/lib/admin/reminders';
import { earningsSummary, type Earning, type Withdrawal } from '@/lib/professional';

const oneOf = <T extends string>(v: string, allowed: readonly T[]): T | null => (allowed.includes(v as T) ? (v as T) : null);
const nowIso = () => new Date().toISOString();
/** datetime-local inputs carry no time zone; the business runs on Lagos time (UTC+1). */
const lagosIso = (local: string) => {
  const d = new Date(`${local}:00+01:00`);
  return local && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
};

// ================================================================ projects
export async function updateProject(fd: FormData) {
  const id = str(fd, 'project_id');
  const returnTo = `/app/admin/projects/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const title = str(fd, 'title');
  if (!title) back(returnTo, { error: 'Give the project a title.' });
  const status = oneOf(str(fd, 'status'), ['active', 'on_hold', 'completed', 'cancelled']);
  const service = oneOf(str(fd, 'service'), ['single_visit', 'milestone_plan', 'land_check', 'managed']);
  if (!status || !service) back(returnTo, { error: 'Choose a valid status and service.' });
  const budget = num(fd, 'budget_ngn'), fee = num(fd, 'fee_ngn');
  if ((budget ?? 0) < 0 || (fee ?? 0) < 0) back(returnTo, { error: 'Amounts can’t be negative.' });
  const { error } = await supabase.from('projects').update({
    title, status, service, project_manager_id: optStr(fd, 'project_manager_id'),
    address: optStr(fd, 'address'), city: str(fd, 'city') || 'Uyo', state: str(fd, 'state') || 'Akwa Ibom',
    latitude: num(fd, 'latitude'), longitude: num(fd, 'longitude'),
    budget_ngn: budget == null ? null : Math.round(budget), fee_ngn: fee == null ? null : Math.round(fee),
    start_date: optStr(fd, 'start_date'), target_completion: optStr(fd, 'target_completion'),
    contractor_name: optStr(fd, 'contractor_name'), contractor_phone: optStr(fd, 'contractor_phone'),
  }).eq('id', id);
  if (error) back(returnTo, { error: 'Could not save the project.' });
  await audit(supabase, user.id, 'project.updated', `Edited ${title} (${status!.replace('_', ' ')})`, id);
  back(returnTo, { ok: 'Project saved.' });
}

export async function saveStage(fd: FormData) {
  const id = str(fd, 'project_id');
  const returnTo = `/app/admin/projects/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const stageId = optStr(fd, 'stage_id');
  if (str(fd, 'intent') === 'delete' && stageId) {
    const { count } = await supabase.from('inspection_visits').select('id', { count: 'exact', head: true }).eq('milestone_id', stageId);
    if (count) back(returnTo, { error: 'This stage has inspection visits, so it has to stay.' });
    const { error } = await supabase.from('milestones').delete().eq('id', stageId);
    if (error) back(returnTo, { error: 'Could not remove the stage.' });
    await audit(supabase, user.id, 'stage.removed', `Removed the stage ${str(fd, 'name')}`, id);
    back(returnTo, { ok: 'Stage removed.' });
  }
  const name = str(fd, 'name');
  const status = oneOf(str(fd, 'status'), ['not_started', 'in_progress', 'completed', 'delayed']) ?? 'not_started';
  if (!name) back(returnTo, { error: 'Name the stage.' });
  const row = {
    name, status, sort_order: num(fd, 'sort_order') ?? 99,
    progress: status === 'completed' ? 100 : Math.round(Math.min(100, Math.max(0, num(fd, 'progress') ?? 0))),
    start_date: optStr(fd, 'start_date'), end_date: optStr(fd, 'end_date'),
  };
  const { error } = stageId
    ? await supabase.from('milestones').update(row).eq('id', stageId)
    : await supabase.from('milestones').insert({ ...row, project_id: id });
  if (error) back(returnTo, { error: 'Could not save the stage.' });
  await audit(supabase, user.id, 'stage.saved', `${stageId ? 'Updated' : 'Added'} the stage ${name}`, id);
  back(returnTo, { ok: stageId ? 'Stage saved.' : 'Stage added.' });
}

export async function removeTeamMember(fd: FormData) {
  const id = str(fd, 'project_id');
  const returnTo = `/app/admin/projects/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const { error } = await supabase.from('project_team').delete().eq('project_id', id).eq('profile_id', str(fd, 'profile_id'));
  if (error) back(returnTo, { error: 'Could not remove them.' });
  await audit(supabase, user.id, 'team.removed', `Removed ${str(fd, 'name')} from the team`, id);
  back(returnTo, { ok: 'Removed from the project.' });
}

// ================================================================ schedule
/** Why this inspector must not take this project, or null if nothing is on record. */
async function contractorLink(supabase: SupabaseClient, inspectorId: string, projectId: string): Promise<string | null> {
  const [{ data: project }, { data: partner }] = await Promise.all([
    supabase.from('projects').select('contractor_name').eq('id', projectId).maybeSingle(),
    supabase.from('partners').select('id, full_name, status, suspended_at').eq('profile_id', inspectorId).maybeSingle(),
  ]);
  if (partner?.suspended_at) return `${partner.full_name} is suspended.`;
  if (!partner || !project?.contractor_name) return null;
  const { data: links } = await supabase.from('independence_declarations').select('contractor_name').eq('partner_id', partner.id).eq('has_link', true);
  const same = (links ?? []).some((l) => l.contractor_name.trim().toLowerCase() === project.contractor_name!.trim().toLowerCase());
  return same ? `${partner.full_name} has a recorded link to ${project.contractor_name}. Choose another inspector.` : null;
}

async function clash(supabase: SupabaseClient, inspectorId: string, when: string, exceptId?: string) {
  const t = new Date(when).getTime();
  const { data } = await supabase.from('inspection_visits').select('id').eq('inspector_id', inspectorId).in('status', ['scheduled', 'in_progress'])
    .gt('scheduled_for', new Date(t - 2 * 3_600_000).toISOString()).lt('scheduled_for', new Date(t + 2 * 3_600_000).toISOString());
  return (data ?? []).some((v) => v.id !== exceptId);
}

export async function planVisit(fd: FormData) {
  const returnTo = '/app/admin/schedule';
  const { supabase, user } = await staffAction(returnTo, 'schedule');
  const when = lagosIso(str(fd, 'scheduled_for'));
  const projectId = str(fd, 'project_id'), inspectorId = str(fd, 'inspector_id');
  if (!when || !projectId || !inspectorId) back(returnTo, { error: 'Choose a project, an inspector and a time.' });
  if (new Date(when!).getTime() < Date.now()) back(returnTo, { error: 'Choose a time in the future.' });
  const link = await contractorLink(supabase, inspectorId, projectId);
  if (link) back(returnTo, { error: link });
  if (await clash(supabase, inspectorId, when!)) back(returnTo, { error: 'That inspector already has a visit within two hours of this one.' });
  const { error } = await supabase.from('inspection_visits').insert({ project_id: projectId, inspector_id: inspectorId, scheduled_for: when, milestone_id: null });
  if (error) back(returnTo, { error: 'Could not plan the visit.' });
  await audit(supabase, user.id, 'visit.scheduled', 'Planned an inspection visit', projectId);
  back(returnTo, { ok: 'Visit planned.' });
}

export async function changeVisit(fd: FormData) {
  const returnTo = '/app/admin/schedule';
  const { supabase, user } = await staffAction(returnTo, 'schedule');
  const id = str(fd, 'visit_id');
  const { data: visit } = await supabase.from('inspection_visits').select('id, project_id, inspector_id, status, scheduled_for').eq('id', id).maybeSingle();
  if (!visit) back(returnTo, { error: 'Visit not found.' });
  if (visit!.status !== 'scheduled') back(returnTo, { error: 'Only a visit that hasn’t started can be changed.' });
  if (str(fd, 'intent') === 'cancel') {
    const { error } = await supabase.from('inspection_visits').update({ status: 'cancelled' }).eq('id', id).eq('status', 'scheduled');
    if (error) back(returnTo, { error: 'Could not cancel the visit.' });
    await audit(supabase, user.id, 'visit.cancelled', 'Cancelled an inspection visit', visit!.project_id);
    back(returnTo, { ok: 'Visit cancelled.' });
  }
  const when = lagosIso(str(fd, 'scheduled_for')) ?? visit!.scheduled_for;
  const inspectorId = str(fd, 'inspector_id') || visit!.inspector_id;
  const link = await contractorLink(supabase, inspectorId, visit!.project_id);
  if (link) back(returnTo, { error: link });
  if (await clash(supabase, inspectorId, when, id)) back(returnTo, { error: 'That inspector already has a visit within two hours of this one.' });
  const moved = inspectorId !== visit!.inspector_id;
  const { error } = await supabase.from('inspection_visits').update({
    inspector_id: inspectorId, scheduled_for: when, ...(moved ? { conflict_declared: false, conflict_declared_at: null } : {}),
  }).eq('id', id).eq('status', 'scheduled');
  if (error) back(returnTo, { error: 'Could not change the visit.' });
  await audit(supabase, user.id, moved ? 'visit.reassigned' : 'visit.moved', moved ? 'Gave a visit to another inspector' : 'Moved a visit to a new time', visit!.project_id);
  back(returnTo, { ok: moved ? 'Visit reassigned. The new inspector must make their own independence declaration.' : 'Visit updated.' });
}

// ================================================================ evidence and spot checks
export async function reviewEvidence(fd: FormData) {
  const returnTo = '/app/admin/evidence';
  const { supabase, user } = await staffAction(returnTo, 'review');
  const outcome = oneOf(str(fd, 'outcome'), ['accepted', 'rejected']);
  const note = optStr(fd, 'note')?.slice(0, 500) ?? null;
  if (!outcome) back(returnTo, { error: 'Choose accept or reject.' });
  if (!note) back(returnTo, { error: 'Write a short reason, so the decision can be explained later.' });
  const { error } = await supabase.from('evidence_reviews').upsert({ media_id: str(fd, 'media_id'), outcome, note, reviewed_by: user.id }, { onConflict: 'media_id' });
  if (error) back(returnTo, { error: 'Could not save the decision.' });
  await audit(supabase, user.id, `evidence.${outcome}`, `${outcome === 'accepted' ? 'Accepted' : 'Rejected'} a flagged photo: ${note}`, optStr(fd, 'project_id'));
  back(returnTo, { ok: 'Decision saved. The photo itself is unchanged.' });
}

export async function pickSpotCheck() {
  const returnTo = '/app/admin/spot-checks';
  const { supabase, user } = await staffAction(returnTo, 'review');
  const [{ data: reports }, { data: past }] = await Promise.all([
    supabase.from('inspection_reports').select('id, project_id').eq('status', 'submitted').gte('submitted_at', new Date(Date.now() - 180 * 86_400_000).toISOString()),
    supabase.from('spot_checks').select('report_id'),
  ]);
  const used = new Set((past ?? []).map((p) => p.report_id));
  const pool = (reports ?? []).filter((r) => !used.has(r.id));
  if (!pool.length) back(returnTo, { error: 'Every report from the last six months has already been picked.' });
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const { error } = await supabase.from('spot_checks').insert({ report_id: pick.id, project_id: pick.project_id, picked_by: user.id });
  if (error) back(returnTo, { error: 'Could not pick a report.' });
  await audit(supabase, user.id, 'spot_check.picked', 'Picked a random report for a spot check', pick.project_id);
  back(returnTo, { ok: 'Picked one report at random.' });
}

export async function finishSpotCheck(fd: FormData) {
  const returnTo = '/app/admin/spot-checks';
  const { supabase, user } = await staffAction(returnTo, 'review');
  const status = oneOf(str(fd, 'status'), ['passed', 'failed']);
  const note = str(fd, 'note');
  if (!status || !note) back(returnTo, { error: 'Say what you checked and whether it passed.' });
  const { error } = await supabase.from('spot_checks').update({ status, note: note.slice(0, 1000), checked_by: user.id, checked_at: nowIso() }).eq('id', str(fd, 'check_id')).eq('status', 'open');
  if (error) back(returnTo, { error: 'Could not save the result.' });
  await audit(supabase, user.id, `spot_check.${status}`, `Spot check ${status}: ${note}`, optStr(fd, 'project_id'));
  back(returnTo, { ok: 'Spot check saved.' });
}

// ================================================================ professionals
export async function suspendPartner(fd: FormData) {
  const returnTo = '/app/admin/partners';
  const { supabase, user } = await staffAction(returnTo, 'professionals');
  const lift = str(fd, 'intent') === 'lift';
  const reason = str(fd, 'reason');
  if (!lift && !reason) back(returnTo, { error: 'Give a reason for the suspension.' });
  const { data: p, error } = await supabase.from('partners')
    .update(lift ? { suspended_at: null, suspended_reason: null } : { suspended_at: nowIso(), suspended_reason: reason.slice(0, 500) })
    .eq('id', str(fd, 'partner_id')).select('full_name, profile_id').single();
  if (error || !p) back(returnTo, { error: 'Could not change the suspension.' });
  await audit(supabase, user.id, lift ? 'partner.unsuspended' : 'partner.suspended', lift ? `Lifted the suspension on ${p!.full_name}` : `Suspended ${p!.full_name}: ${reason}`);
  if (lift) back(returnTo, { ok: 'Suspension lifted. They’re back in the client directory.' });
  const { count } = p!.profile_id
    ? await supabase.from('inspection_visits').select('id', { count: 'exact', head: true }).eq('inspector_id', p!.profile_id).eq('status', 'scheduled')
    : { count: 0 };
  back(returnTo, { ok: `Suspended. Clients can no longer find or request them.${count ? ` Reassign their ${count} planned visit${count > 1 ? 's' : ''} on the schedule.` : ''}` });
}

export async function recheckPartner(fd: FormData) {
  const returnTo = '/app/admin/partners';
  const { supabase, user } = await staffAction(returnTo, 'professionals');
  if (fd.get('confirmed') !== 'yes') back(returnTo, { error: 'Tick the box to confirm you checked the register.' });
  const next = new Date();
  next.setFullYear(next.getFullYear() + 1);
  const { data: p, error } = await supabase.from('partners').update({ verified_at: nowIso(), next_review_on: next.toISOString().slice(0, 10) })
    .eq('id', str(fd, 'partner_id')).eq('status', 'verified').select('full_name, registration_body').single();
  if (error || !p) back(returnTo, { error: 'Could not record the check.' });
  await audit(supabase, user.id, 'partner.rechecked', `Yearly check passed for ${p!.full_name} (${p!.registration_body ?? 'no body on file'})`);
  back(returnTo, { ok: 'Yearly check recorded. The next one is due in a year.' });
}

export async function decideCertificate(fd: FormData) {
  const returnTo = '/app/admin/partners';
  const { supabase, user } = await staffAction(returnTo, 'professionals');
  const status = oneOf(str(fd, 'status'), ['verified', 'rejected']);
  if (!status) back(returnTo, { error: 'Choose verified or rejected.' });
  const { error } = await supabase.from('professional_certificates').update({ status }).eq('id', str(fd, 'certificate_id'));
  if (error) back(returnTo, { error: 'Could not update the certificate.' });
  await audit(supabase, user.id, `certificate.${status}`, `${status === 'verified' ? 'Verified' : 'Rejected'} the certificate ${str(fd, 'title')}`);
  back(returnTo, { ok: `Certificate ${status}.` });
}

export async function addDeclaration(fd: FormData) {
  const returnTo = '/app/admin/independence';
  const { supabase, user } = await staffAction(returnTo, 'professionals', 'projects');
  const contractor = str(fd, 'contractor_name');
  const link = str(fd, 'has_link');
  if (!str(fd, 'partner_id') || contractor.length < 2 || !['yes', 'no'].includes(link)) back(returnTo, { error: 'Choose a professional, name the contractor and say if there is a link.' });
  if (link === 'yes' && !str(fd, 'detail')) back(returnTo, { error: 'Describe the link.' });
  const { error } = await supabase.from('independence_declarations').insert({
    partner_id: str(fd, 'partner_id'), project_id: optStr(fd, 'project_id'), contractor_name: contractor.slice(0, 160),
    has_link: link === 'yes', detail: optStr(fd, 'detail')?.slice(0, 1000) ?? null, recorded_by: user.id,
  });
  if (error) back(returnTo, { error: 'Could not save the declaration.' });
  await audit(supabase, user.id, 'independence.recorded', `Recorded ${link === 'yes' ? 'a link' : 'no link'} to ${contractor}`);
  back(returnTo, { ok: link === 'yes' ? 'Saved. They can’t be assigned to that contractor’s sites.' : 'Declaration saved.' });
}

// ================================================================ money
export async function issueInvoice(fd: FormData) {
  const returnTo = '/app/admin/invoices';
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const amount = num(fd, 'amount_ngn'), description = str(fd, 'description'), projectId = str(fd, 'project_id');
  const due = optStr(fd, 'due_on'), today = nowIso().slice(0, 10);
  if (!projectId || !description || !amount || amount <= 0) back(returnTo, { error: 'Choose a project and enter a description and an amount.' });
  if (due && due < today) back(returnTo, { error: 'The due date is in the past.' });
  const status = str(fd, 'status') === 'draft' ? 'draft' : 'sent';
  const { error } = await supabase.from('invoices').insert({ project_id: projectId, description, amount_ngn: Math.round(amount!), status, issued_on: today, due_on: due });
  if (error) back(returnTo, { error: 'Could not create the invoice.' });
  await audit(supabase, user.id, 'invoice.created', `${status === 'sent' ? 'Issued' : 'Drafted'} an invoice for ${naira(amount)}: ${description}`, projectId);
  back(returnTo, { ok: status === 'sent' ? 'Invoice issued. The owner can see and pay it in their portal.' : 'Draft saved. The owner can’t see it yet.' });
}

export async function requestRefund(fd: FormData) {
  const returnTo = '/app/admin/invoices';
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const number = str(fd, 'invoice_number').toUpperCase(), amount = Math.round(num(fd, 'amount_ngn') ?? 0), reason = str(fd, 'reason');
  const { data: inv } = await supabase.from('invoices').select('id, project_id, amount_ngn, status').eq('number', number).maybeSingle();
  if (!inv) back(returnTo, { error: `No invoice with the number ${number}.` });
  if (inv!.status !== 'paid') back(returnTo, { error: 'Only a paid invoice can be refunded.' });
  if (amount <= 0 || reason.length < 3) back(returnTo, { error: 'Enter an amount and a reason.' });
  const { data: other } = await supabase.from('refunds').select('amount_ngn, status').eq('invoice_id', inv!.id);
  const used = (other ?? []).filter((r) => r.status !== 'declined').reduce((s, r) => s + Number(r.amount_ngn), 0);
  if (used + amount > Number(inv!.amount_ngn)) back(returnTo, { error: `At most ${naira(Number(inv!.amount_ngn) - used)} of this invoice can still be refunded.` });
  const { error } = await supabase.from('refunds').insert({ invoice_id: inv!.id, project_id: inv!.project_id, amount_ngn: amount, reason: reason.slice(0, 500), status: 'requested', requested_by: user.id });
  if (error) back(returnTo, { error: 'Could not save the refund.' });
  await audit(supabase, user.id, 'refund.requested', `Asked for a ${naira(amount)} refund on ${number}`, inv!.project_id);
  back(returnTo, { ok: 'Refund recorded. Send it from your Paystack dashboard, then mark it sent here.' });
}

export async function settleRefund(fd: FormData) {
  const returnTo = '/app/admin/invoices';
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const status = oneOf(str(fd, 'status'), ['completed', 'declined']);
  const ref = optStr(fd, 'provider_reference');
  if (!status) back(returnTo, { error: 'Choose sent or declined.' });
  if (status === 'completed' && !ref) back(returnTo, { error: 'Enter the Paystack or bank reference.' });
  const { data: r, error } = await supabase.from('refunds').update({ status, provider_reference: ref, completed_by: user.id, completed_at: nowIso() })
    .eq('id', str(fd, 'refund_id')).eq('status', 'requested').select('amount_ngn, project_id').single();
  if (error || !r) back(returnTo, { error: 'Could not update the refund.' });
  await audit(supabase, user.id, `refund.${status}`, `Marked a ${naira(r!.amount_ngn)} refund as ${status === 'completed' ? `sent (${ref})` : 'declined'}`, r!.project_id);
  back(returnTo, { ok: status === 'completed' ? 'Refund marked as sent.' : 'Refund declined.' });
}

export async function addEarning(fd: FormData) {
  const returnTo = '/app/admin/payouts';
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const amount = Math.round(num(fd, 'amount_ngn') ?? 0), service = str(fd, 'service'), partnerId = str(fd, 'partner_id'), projectId = str(fd, 'project_id');
  if (!partnerId || !projectId || !service || amount <= 0) back(returnTo, { error: 'Choose a professional and project, and enter the work and fee.' });
  const [{ data: p }, { data: project }] = await Promise.all([
    supabase.from('partners').select('full_name, profile_id').eq('id', partnerId).maybeSingle(),
    supabase.from('projects').select('title').eq('id', projectId).maybeSingle(),
  ]);
  if (!p || !project) back(returnTo, { error: 'Professional or project not found.' });
  const { error } = await supabase.from('professional_earnings').insert({
    partner_id: partnerId, profile_id: p!.profile_id, project_id: projectId, project_title: project!.title, service: service.slice(0, 160), amount_ngn: amount, status: 'pending', earned_on: nowIso().slice(0, 10),
  });
  if (error) back(returnTo, { error: 'Could not add the fee.' });
  await audit(supabase, user.id, 'earning.added', `Added ${naira(amount)} for ${p!.full_name}: ${service}`, projectId);
  back(returnTo, { ok: 'Fee added. Clear it when the work is accepted, so they can withdraw it.' });
}

export async function clearEarning(fd: FormData) {
  const returnTo = '/app/admin/payouts';
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const { data: e, error } = await supabase.from('professional_earnings').update({ status: 'available' }).eq('id', str(fd, 'earning_id')).eq('status', 'pending').select('amount_ngn, service, project_id').single();
  if (error || !e) back(returnTo, { error: 'Could not clear the fee.' });
  await audit(supabase, user.id, 'earning.cleared', `Cleared ${naira(e!.amount_ngn)} for ${e!.service}`, e!.project_id);
  back(returnTo, { ok: 'Cleared. They can withdraw it now.' });
}

export async function settleWithdrawal(fd: FormData) {
  const returnTo = '/app/admin/payouts';
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const status = oneOf(str(fd, 'status'), ['paid', 'failed']);
  const note = optStr(fd, 'note')?.slice(0, 300) ?? null;
  if (!status) back(returnTo, { error: 'Choose paid or failed.' });
  if (!note) back(returnTo, { error: status === 'paid' ? 'Enter the bank transfer reference.' : 'Say why it failed.' });
  const { data: w } = await supabase.from('professional_withdrawals').select('id, partner_id, amount_ngn, partner:partners(full_name, suspended_at)').eq('id', str(fd, 'withdrawal_id')).eq('status', 'processing').maybeSingle();
  if (!w) back(returnTo, { error: 'That withdrawal has already been settled.' });
  const partner = w!.partner as unknown as { full_name: string; suspended_at: string | null } | null;
  if (status === 'paid') {
    const [{ data: e }, { data: all }] = await Promise.all([
      supabase.from('professional_earnings').select('amount_ngn, status').eq('partner_id', w!.partner_id),
      supabase.from('professional_withdrawals').select('id, amount_ngn, status').eq('partner_id', w!.partner_id),
    ]);
    const others = ((all ?? []) as (Withdrawal & { id: string })[]).filter((x) => x.id !== w!.id);
    if (Number(w!.amount_ngn) > earningsSummary((e ?? []) as Earning[], others).available) back(returnTo, { error: 'This is more than they have earned. Check their fees before paying.' });
  }
  const { error } = await supabase.from('professional_withdrawals').update({ status, note, settled_by: user.id, settled_at: nowIso() }).eq('id', w!.id).eq('status', 'processing');
  if (error) back(returnTo, { error: 'Could not update the withdrawal.' });
  await audit(supabase, user.id, `withdrawal.${status}`, `${status === 'paid' ? 'Paid' : 'Marked as failed:'} ${naira(w!.amount_ngn)} to ${partner?.full_name ?? 'a professional'} (${note})`);
  back(returnTo, { ok: status === 'paid' ? 'Marked as paid.' : 'Marked as failed. The money is back in their balance.' });
}

// ================================================================ people
export async function updateAccess(fd: FormData) {
  const id = str(fd, 'profile_id');
  const returnTo = `/app/admin/people/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'people');
  if (id === user.id) back(returnTo, { error: 'You can’t change your own access. Ask another admin.' });
  const role = oneOf(str(fd, 'role'), ['customer', 'inspector', 'ops', 'admin']);
  if (!role) back(returnTo, { error: 'Choose a valid role.' });
  const staffRole = role === 'ops' ? oneOf(str(fd, 'staff_role'), STAFF_ROLES) ?? 'operations' : null;
  const { data: p, error } = await supabase.from('profiles').update({ role, staff_role: staffRole }).eq('id', id).select('full_name').single();
  if (error || !p) back(returnTo, { error: 'Could not change the role.' });
  await audit(supabase, user.id, 'account.role', `Made ${p!.full_name} ${role === 'ops' ? `staff (${staffRole})` : role}`);
  back(returnTo, { ok: 'Access updated.' });
}

export async function suspendAccount(fd: FormData) {
  const id = str(fd, 'profile_id');
  const returnTo = `/app/admin/people/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'people');
  if (id === user.id) back(returnTo, { error: 'You can’t suspend your own account.' });
  const lift = str(fd, 'intent') === 'lift';
  const reason = str(fd, 'reason');
  if (!lift && !reason) back(returnTo, { error: 'Give a reason.' });
  const { data: p, error } = await supabase.from('profiles')
    .update(lift ? { suspended_at: null, suspended_reason: null } : { suspended_at: nowIso(), suspended_reason: reason.slice(0, 500) })
    .eq('id', id).select('full_name').single();
  if (error || !p) back(returnTo, { error: 'Could not change the account.' });
  await audit(supabase, user.id, lift ? 'account.restored' : 'account.suspended', lift ? `Restored ${p!.full_name}’s account` : `Suspended ${p!.full_name}: ${reason}`);
  back(returnTo, { ok: lift ? 'Account restored.' : 'Account suspended. They’re locked out from their next click.' });
}

// ================================================================ messages and complaints
export async function replyToThread(fd: FormData) {
  const threadId = str(fd, 'thread_id');
  const { supabase, user } = await staffAction('/app/admin/messages', 'clients');
  const body = str(fd, 'body').slice(0, 4000);
  if (!body) back('/app/admin/messages', { error: 'Write a reply first.' });
  const { data: t } = await supabase.from('threads').select('id, kind, project_id, title').eq('id', threadId).maybeSingle();
  if (!t) back('/app/admin/messages', { error: 'Conversation not found.' });
  if (t!.kind === 'legal') back('/app/admin/messages', { error: 'Legal conversations are between the owner and their lawyer.' });
  const { error } = await supabase.from('messages').insert({ thread_id: threadId, sender_id: user.id, body });
  if (error) back('/app/admin/messages', { error: 'Could not send the reply.' });
  await audit(supabase, user.id, 'message.reply', `Replied in “${t!.title}”`, t!.project_id);
  back('/app/admin/messages', { ok: 'Reply sent.' });
}

const CHANNELS = ['phone', 'whatsapp', 'email', 'portal', 'in_person'] as const;
const CATEGORIES = ['late_report', 'report_quality', 'conduct', 'billing', 'contractor_dispute', 'other'] as const;
const PRIORITIES = ['low', 'normal', 'high'] as const;

export async function logComplaint(fd: FormData) {
  const returnTo = '/app/admin/complaints';
  const { supabase, user } = await staffAction(returnTo, 'clients');
  const subject = str(fd, 'subject'), raisedBy = str(fd, 'raised_by');
  if (subject.length < 3 || raisedBy.length < 2) back(returnTo, { error: 'Say who complained and what about.' });
  const { data: c, error } = await supabase.from('complaints').insert({
    subject: subject.slice(0, 160), raised_by: raisedBy.slice(0, 160), detail: optStr(fd, 'detail')?.slice(0, 4000) ?? null,
    project_id: optStr(fd, 'project_id'), assigned_to: optStr(fd, 'assigned_to'), due_on: optStr(fd, 'due_on'),
    channel: oneOf(str(fd, 'channel'), CHANNELS) ?? 'phone', category: oneOf(str(fd, 'category'), CATEGORIES) ?? 'other', priority: oneOf(str(fd, 'priority'), PRIORITIES) ?? 'normal',
  }).select('id, number').single();
  if (error || !c) back(returnTo, { error: 'Could not log the complaint.' });
  await audit(supabase, user.id, 'complaint.logged', `Logged ${c!.number}: ${subject}`, optStr(fd, 'project_id'));
  back(`/app/admin/complaints/${c!.id}`, { ok: `Logged as ${c!.number}.` });
}

export async function updateComplaint(fd: FormData) {
  const id = str(fd, 'complaint_id');
  const returnTo = `/app/admin/complaints/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'clients', 'review', 'finance');
  const status = oneOf(str(fd, 'status'), ['open', 'in_progress', 'resolved']);
  const resolution = optStr(fd, 'resolution')?.slice(0, 2000) ?? null;
  if (!status) back(returnTo, { error: 'Choose a valid status.' });
  if (status === 'resolved' && !resolution) back(returnTo, { error: 'Write how it was resolved before closing it.' });
  const { data: c, error } = await supabase.from('complaints').update({
    status, resolution, assigned_to: optStr(fd, 'assigned_to'), priority: oneOf(str(fd, 'priority'), PRIORITIES) ?? 'normal', due_on: optStr(fd, 'due_on'),
    resolved_at: status === 'resolved' ? nowIso() : null,
  }).eq('id', id).select('number, project_id').single();
  if (error || !c) back(returnTo, { error: 'Could not update the complaint.' });
  await audit(supabase, user.id, `complaint.${status}`, `${c!.number} is now ${status!.replace('_', ' ')}`, c!.project_id);
  back(returnTo, { ok: 'Complaint updated.' });
}

export async function addComplaintNote(fd: FormData) {
  const id = str(fd, 'complaint_id');
  const returnTo = `/app/admin/complaints/${id}`;
  const { supabase, user } = await staffAction(returnTo, 'clients', 'review', 'finance');
  const body = str(fd, 'body').slice(0, 2000);
  if (!body) back(returnTo, { error: 'Write the note first.' });
  const { error } = await supabase.from('complaint_notes').insert({ complaint_id: id, author_id: user.id, body });
  if (error) back(returnTo, { error: 'Could not add the note.' });
  back(returnTo, { ok: 'Note added.' });
}

export async function markReminderSent(fd: FormData) {
  const returnTo = '/app/admin/reminders';
  const { supabase, user } = await staffAction(returnTo, 'clients');
  const { error } = await supabase.from('reminder_log').upsert({ reminder_key: str(fd, 'key'), channel: oneOf(str(fd, 'channel'), ['whatsapp', 'email', 'phone']) ?? 'whatsapp', sent_by: user.id }, { onConflict: 'reminder_key', ignoreDuplicates: true });
  if (error) back(returnTo, { error: 'Could not save that.' });
  back(returnTo, { ok: 'Marked as sent.' });
}

// ================================================================ website, checklists and templates
async function saveContent(returnTo: string, key: string, value: unknown, what: string): Promise<never> {
  const { supabase, user } = await staffAction(returnTo, 'settings');
  const { error } = await supabase.from('site_content').upsert({ key, value, updated_by: user.id, updated_at: nowIso() }, { onConflict: 'key' });
  if (error) back(returnTo, { error: 'Could not save.' });
  await audit(supabase, user.id, 'content.saved', `Edited the ${what}`);
  revalidatePath('/', 'layout');
  back(returnTo, { ok: 'Saved. The change is live.' });
}

export async function saveServices(fd: FormData) {
  const keys = fd.getAll('key').map(String).filter((k) => ['single_visit', 'milestone_plan', 'land_check', 'managed'].includes(k));
  const value = keys.map((key) => ({
    key, name: str(fd, `name_${key}`).slice(0, 80) || key, blurb: str(fd, `blurb_${key}`).slice(0, 400), detail: str(fd, `detail_${key}`).slice(0, 600),
    price: Math.round(Math.max(0, num(fd, `price_${key}`) ?? 0)) || null, comingSoon: fd.get(`soon_${key}`) === 'on',
  }));
  return saveContent('/app/admin/content', 'services', value, 'services and prices');
}

export async function saveFaq(fd: FormData) {
  const q = fd.getAll('question').map((v) => String(v).trim()), a = fd.getAll('answer').map((v) => String(v).trim());
  const value = q.map((x, i) => [x.slice(0, 200), (a[i] ?? '').slice(0, 1500)]).filter(([x, y]) => x && y);
  if (!value.length) back('/app/admin/content', { error: 'Keep at least one question.' });
  return saveContent('/app/admin/content', 'faq', value, 'FAQs');
}

export async function saveSiteText(fd: FormData) {
  const v = { heroTitle: str(fd, 'heroTitle').slice(0, 120), heroText: str(fd, 'heroText').slice(0, 400), phone: str(fd, 'phone').slice(0, 40), whatsapp: str(fd, 'whatsapp').replace(/\D/g, '').slice(0, 20), email: str(fd, 'email').slice(0, 200), city: str(fd, 'city').slice(0, 80) };
  if (!v.heroTitle || !v.phone || !/^\S+@\S+\.\S+$/.test(v.email)) back('/app/admin/content', { error: 'Enter a headline, a phone number and a valid email.' });
  return saveContent('/app/admin/content', 'site', v, 'website text');
}

export async function saveChecklists(fd: FormData) {
  const lines = (v: FormDataEntryValue | string) => String(v).split('\n').map((s) => s.trim().slice(0, 200)).filter(Boolean).slice(0, 40);
  const names = fd.getAll('stage_name').map((v) => String(v).trim().slice(0, 80)), items = fd.getAll('stage_items').map(lines);
  const stages = names.map((name, i) => ({ name, items: items[i] ?? [] })).filter((s) => s.name);
  const general = lines(str(fd, 'general'));
  if (!stages.length || !general.length) back('/app/admin/checklists', { error: 'Keep at least one stage and one general check.' });
  return saveContent('/app/admin/checklists', 'checklists', { stages, general }, 'stage checklists');
}

export async function saveTemplate(fd: FormData) {
  const returnTo = '/app/admin/templates';
  const { supabase, user } = await staffAction(returnTo, 'settings');
  const key = str(fd, 'key'), body = str(fd, 'body').slice(0, 2000), subject = str(fd, 'subject').slice(0, 160);
  const t = TEMPLATES[key];
  if (!t || !body) back(returnTo, { error: 'Write the message first.' });
  const unknown = [...`${subject} ${body}`.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).filter((w) => !t.fields.includes(w));
  if (unknown.length) back(returnTo, { error: `This message can’t fill in {{${unknown[0]}}}. Use: ${t.fields.map((f) => `{{${f}}}`).join(', ')}.` });
  const { error } = await supabase.from('message_templates').upsert({ key, subject, body, updated_at: nowIso() }, { onConflict: 'key' });
  if (error) back(returnTo, { error: 'Could not save the message.' });
  await audit(supabase, user.id, 'template.saved', `Edited the message “${t.name}”`);
  back(returnTo, { ok: 'Message saved.' });
}

/** Remembers when this person last opened the bell, so only newer items count as new. */
export async function markNotificationsSeen() {
  await requireStaff();
  (await cookies()).set('pl_seen_at', nowIso(), { path: '/app', httpOnly: true, sameSite: 'lax', maxAge: 31_536_000 });
}
