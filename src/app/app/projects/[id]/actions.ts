'use server';

import { requireUser, staffAction } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { back, num, optStr, str } from '@/lib/actions';

/** datetime-local inputs carry no time zone; the business runs on Lagos time (UTC+1). */
const lagosIso = (local: string) => (local ? new Date(`${local}:00+01:00`).toISOString() : null);

// ---------------------------------------------------------------- schedule & stages
export async function scheduleVisit(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'schedule');
  const scheduledFor = lagosIso(str(fd, 'scheduled_for'));
  if (!scheduledFor) back(returnTo, { error: 'Choose a date and time for the visit.' });
  const { error } = await supabase.from('inspection_visits').insert({
    project_id: str(fd, 'project_id'),
    milestone_id: optStr(fd, 'milestone_id'),
    inspector_id: str(fd, 'inspector_id'),
    scheduled_for: scheduledFor,
  });
  if (error) back(returnTo, { error: 'Could not schedule the visit.' });
  await audit(supabase, user.id, 'visit.scheduled', 'Scheduled an inspection visit', str(fd, 'project_id'));
  back(returnTo, { ok: 'Inspection visit scheduled.' });
}

export async function updateMilestone(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const progress = Math.min(100, Math.max(0, num(fd, 'progress') ?? 0));
  const status = str(fd, 'status');
  const { error } = await supabase
    .from('milestones')
    .update({
      progress: status === 'completed' ? 100 : progress,
      status,
      start_date: optStr(fd, 'start_date'),
      end_date: optStr(fd, 'end_date'),
    })
    .eq('id', str(fd, 'milestone_id'));
  if (error) back(returnTo, { error: 'Could not update the stage.' });
  back(returnTo, { ok: 'Stage updated.' });
}

// ---------------------------------------------------------------- approvals
export async function createApproval(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const title = str(fd, 'title');
  if (!title) back(returnTo, { error: 'Give the approval a title.' });
  const { error } = await supabase.from('approvals').insert({
    project_id: str(fd, 'project_id'),
    title,
    kind: str(fd, 'kind') || 'payment_request',
    description: optStr(fd, 'description'),
    amount_ngn: num(fd, 'amount_ngn'),
    requested_by_name: optStr(fd, 'requested_by_name'),
  });
  if (error) back(returnTo, { error: 'Could not create the approval request.' });
  back(returnTo, { ok: 'Approval request sent to the owner.' });
}

export async function decideApproval(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase } = await requireUser();
  const decision = str(fd, 'decision');
  if (decision !== 'approved' && decision !== 'rejected') back(returnTo, { error: 'Choose approve or reject.' });
  const { error } = await supabase.rpc('decide_approval', {
    p_approval_id: str(fd, 'approval_id'),
    p_decision: decision,
    p_note: str(fd, 'note'),
  });
  if (error) back(returnTo, { error: error.message });
  back(returnTo, { ok: decision === 'approved' ? 'Approved.' : 'Rejected.' });
}

// ---------------------------------------------------------------- expenses
export async function addExpense(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await requireUser();
  const amount = num(fd, 'amount_ngn');
  const description = str(fd, 'description');
  if (!description || amount == null || amount < 0) back(returnTo, { error: 'Enter a description and an amount.' });
  const { error } = await supabase.from('expenses').insert({
    project_id: str(fd, 'project_id'),
    description,
    category: str(fd, 'category') || 'materials',
    amount_ngn: Math.round(amount!),
    incurred_on: optStr(fd, 'incurred_on') ?? new Date().toISOString().slice(0, 10),
    recorded_by: user.id,
  });
  if (error) back(returnTo, { error: 'Could not save the expense.' });
  back(returnTo, { ok: 'Expense recorded.' });
}

export async function deleteExpense(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase } = await requireUser();
  const { error } = await supabase.from('expenses').delete().eq('id', str(fd, 'expense_id'));
  if (error) back(returnTo, { error: 'Could not delete the expense.' });
  back(returnTo, { ok: 'Expense deleted.' });
}

// ---------------------------------------------------------------- invoices (Plumbline fees)
export async function createInvoice(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const amount = num(fd, 'amount_ngn');
  const description = str(fd, 'description');
  if (!description || !amount) back(returnTo, { error: 'Enter a description and an amount.' });
  const { error } = await supabase.from('invoices').insert({
    project_id: str(fd, 'project_id'),
    description,
    amount_ngn: Math.round(amount!),
    status: str(fd, 'status') === 'sent' ? 'sent' : 'draft',
    issued_on: optStr(fd, 'issued_on') ?? new Date().toISOString().slice(0, 10),
    due_on: optStr(fd, 'due_on'),
  });
  if (error) back(returnTo, { error: 'Could not create the invoice.' });
  await audit(supabase, user.id, 'invoice.created', `Created an invoice for ₦${Math.round(amount!).toLocaleString('en-NG')}: ${description}`, str(fd, 'project_id'));
  back(returnTo, { ok: 'Invoice created.' });
}

export async function setInvoiceStatus(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'finance');
  const status = str(fd, 'status');
  if (!['draft', 'sent', 'paid', 'overdue', 'cancelled'].includes(status)) back(returnTo, { error: 'Choose a valid status.' });
  const { error } = await supabase
    .from('invoices')
    .update({ status, paid_on: status === 'paid' ? new Date().toISOString().slice(0, 10) : null })
    .eq('id', str(fd, 'invoice_id'));
  if (error) back(returnTo, { error: 'Could not update the invoice.' });
  await audit(supabase, user.id, 'invoice.status', `Marked invoice ${str(fd, 'number') || str(fd, 'invoice_id').slice(0, 8)} as ${status}`);
  back(returnTo, { ok: 'Invoice updated.' });
}

// ---------------------------------------------------------------- materials check
export async function saveMaterial(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase } = await requireUser();
  const row = {
    material: str(fd, 'material'),
    unit: str(fd, 'unit'),
    qty_invoiced: num(fd, 'qty_invoiced') ?? 0,
    qty_delivered: num(fd, 'qty_delivered') ?? 0,
    qty_used: num(fd, 'qty_used') ?? 0,
    notes: optStr(fd, 'notes'),
    last_checked_at: new Date().toISOString(),
  };
  if (!row.material || !row.unit) back(returnTo, { error: 'Enter the material and its unit.' });
  const id = optStr(fd, 'item_id');
  const { error } = id
    ? await supabase.from('inventory_items').update(row).eq('id', id)
    : await supabase.from('inventory_items').insert({ ...row, project_id: str(fd, 'project_id') });
  if (error) back(returnTo, { error: 'Could not save the materials check.' });
  back(returnTo, { ok: 'Materials check saved.' });
}

// ---------------------------------------------------------------- safety
export async function addSafety(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await requireUser();
  const title = str(fd, 'title');
  if (!title) back(returnTo, { error: 'Describe what you observed.' });
  const { error } = await supabase.from('safety_observations').insert({
    project_id: str(fd, 'project_id'),
    visit_id: optStr(fd, 'visit_id'),
    title,
    detail: optStr(fd, 'detail'),
    level: str(fd, 'level') || 'medium',
    reported_by: user.id,
  });
  if (error) back(returnTo, { error: 'Could not log the observation.' });
  back(returnTo, { ok: 'Safety observation logged.' });
}

export async function closeSafety(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'review');
  const { error } = await supabase
    .from('safety_observations')
    .update({ status: 'closed', closed_at: new Date().toISOString() })
    .eq('id', str(fd, 'safety_id'));
  if (error) back(returnTo, { error: 'Could not close the observation.' });
  back(returnTo, { ok: 'Observation closed.' });
}

// ---------------------------------------------------------------- reports
export async function addAddendum(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await requireUser();
  const body = str(fd, 'body');
  if (!body) back(returnTo, { error: 'Write the correction or note first.' });
  const { error } = await supabase.from('report_addenda').insert({ report_id: str(fd, 'report_id'), body, author_id: user.id });
  if (error) back(returnTo, { error: 'Could not add the note.' });
  back(returnTo, { ok: 'Addendum added. The original report is unchanged.' });
}

export async function setDefectStatus(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'review');
  const status = str(fd, 'status');
  const { error } = await supabase
    .from('defects')
    .update({ status, resolved_at: status === 'open' ? null : new Date().toISOString() })
    .eq('id', str(fd, 'defect_id'));
  if (error) back(returnTo, { error: 'Could not update the defect.' });
  back(returnTo, { ok: 'Defect updated.' });
}

export async function releaseReport(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'review');
  const { error } = await supabase.rpc('release_report', { p_report_id: str(fd, 'report_id') });
  if (error) back(returnTo, { error: error.message });
  await audit(supabase, user.id, 'report.released', 'Released an inspection report to the owner', str(fd, 'project_id'));
  back(returnTo, { ok: 'Report released to the owner.' });
}

/** Opens a submitted report again for the inspector. The version they sent is kept. */
export async function sendBackReport(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user } = await staffAction(returnTo, 'review');
  const note = str(fd, 'note');
  if (!note) back(returnTo, { error: 'Say what the inspector needs to fix.' });
  const { error } = await supabase.rpc('send_back_report', { p_report_id: str(fd, 'report_id'), p_note: note });
  if (error) back(returnTo, { error: error.message });
  await audit(supabase, user.id, 'report.returned', `Sent a report back: ${note}`, str(fd, 'project_id'));
  back('/app/admin/review', { ok: 'Sent back to the inspector. The version they submitted is kept on record.' });
}

/** The owner's rating of a released visit; feeds the inspector scorecards. */
export async function rateVisit(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase, user, profile } = await requireUser();
  const stars = num(fd, 'stars');
  if (profile.role !== 'customer' || !stars || stars < 1 || stars > 5) back(returnTo, { error: 'Choose one to five stars.' });
  const { error } = await supabase.from('inspector_ratings').insert({
    visit_id: str(fd, 'visit_id'), inspector_id: str(fd, 'inspector_id'), stars, comment: optStr(fd, 'comment')?.slice(0, 500) ?? null, rated_by: user.id,
  });
  if (error) back(returnTo, { error: 'Could not save your rating.' });
  back(returnTo, { ok: 'Thank you. Your rating helps us choose inspectors.' });
}

// ---------------------------------------------------------------- drawings
export async function decideDrawingAction(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase } = await requireUser();
  const decision = str(fd, 'decision');
  const { error } = await supabase.rpc('decide_drawing', { p_id: str(fd, 'drawing_id'), p_decision: decision, p_note: optStr(fd, 'note') });
  if (error) back(returnTo, { error: error.message });
  back(returnTo, { ok: decision === 'approved' ? 'Drawing approved. The architect has been told.' : 'Changes requested. The architect has been told.' });
}
