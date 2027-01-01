'use server';

import { requireUser } from '@/lib/auth';
import { back, num, optStr, str } from '@/lib/actions';
import { earningsSummary, type Earning, type Withdrawal } from '@/lib/professional';

const UNITS = ['per_visit', 'per_hour', 'per_day', 'per_review', 'per_case', 'per_drawing_set'];

export async function saveListing(fd: FormData) {
  const returnTo = '/app/work/listing';
  const { supabase } = await requireUser();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  if (!partnerId) back(returnTo, { error: 'Only professionals with an application can have a listing.' });

  const rate = num(fd, 'rate_ngn');
  if (rate == null || rate < 0 || rate > 100_000_000) back(returnTo, { error: 'Enter your price in naira.' });
  const unit = str(fd, 'rate_unit');
  const days = fd.getAll('work_days').map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const services = str(fd, 'services').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 8).map((s) => s.slice(0, 60));
  const next = str(fd, 'next_available');

  const row = {
    partner_id: partnerId as string,
    headline: optStr(fd, 'headline')?.slice(0, 160) ?? null,
    bio: optStr(fd, 'bio')?.slice(0, 1200) ?? null,
    city: optStr(fd, 'city')?.slice(0, 80) ?? null,
    rate_ngn: Math.round(rate!),
    rate_unit: UNITS.includes(unit) ? unit : 'per_visit',
    services,
    work_days: days.length ? days : [1, 2, 3, 4, 5],
    next_available: next || null,
    accepting_work: fd.get('accepting_work') === 'on',
  };
  const { data: existing } = await supabase.from('professional_listings').select('partner_id').eq('partner_id', partnerId).maybeSingle();
  const { error } = existing
    ? await supabase.from('professional_listings').update(row).eq('partner_id', partnerId)
    : await supabase.from('professional_listings').insert(row);
  if (error) back(returnTo, { error: 'Could not save your listing.' });
  back(returnTo, { ok: 'Listing saved.' });
}

export async function requestWithdrawal(fd: FormData) {
  const returnTo = '/app/work/earnings';
  const { supabase } = await requireUser();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  if (!partnerId) back(returnTo, { error: 'Only verified professionals can withdraw earnings.' });

  const amount = num(fd, 'amount_ngn');
  // The balance comes from our own records, never from the form.
  const [{ data: earned }, { data: taken }] = await Promise.all([
    supabase.from('professional_earnings').select('amount_ngn, status').eq('partner_id', partnerId),
    supabase.from('professional_withdrawals').select('amount_ngn, status').eq('partner_id', partnerId),
  ]);
  const { available } = earningsSummary((earned ?? []) as Earning[], (taken ?? []) as Withdrawal[]);
  if (amount == null || amount <= 0) back(returnTo, { error: 'Enter an amount to withdraw.' });
  if (amount! > available) back(returnTo, { error: 'That is more than your available balance.' });
  if (amount! < 5000) back(returnTo, { error: 'The minimum withdrawal is ₦5,000.' });

  const { error } = await supabase.from('professional_withdrawals').insert({
    partner_id: partnerId as string,
    amount_ngn: Math.round(amount!),
    status: 'processing',
    method: 'bank_transfer',
  });
  if (error) back(returnTo, { error: 'Could not start the withdrawal. Try again.' });
  back(returnTo, { ok: `Withdrawal of ₦${Math.round(amount!).toLocaleString('en-NG')} started — it usually lands within 1 working day.` });
}

export async function saveProfessionalProfile(fd: FormData) {
  const returnTo = '/app/work/profile';
  const { supabase } = await requireUser();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  if (!partnerId) back(returnTo, { error: 'Only professionals can edit a professional profile.' });

  const row = {
    company: optStr(fd, 'company')?.slice(0, 160) ?? null,
    city: optStr(fd, 'city')?.slice(0, 80) ?? null,
    phone: optStr(fd, 'phone')?.slice(0, 40) ?? null,
    years_experience: num(fd, 'years_experience'),
  };
  const { error } = await supabase.from('partners').update(row).eq('id', partnerId);
  if (error) back(returnTo, { error: 'Could not save your profile.' });
  back(returnTo, { ok: 'Profile updated.' });
}

export async function addCertificate(fd: FormData) {
  const returnTo = '/app/work/profile';
  const { supabase } = await requireUser();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  if (!partnerId) back(returnTo, { error: 'Only professionals can add certificates.' });

  const title = str(fd, 'title');
  if (!title) back(returnTo, { error: 'Give the certificate a name.' });
  const { error } = await supabase.from('professional_certificates').insert({
    partner_id: partnerId as string,
    kind: str(fd, 'kind') || 'other',
    body: optStr(fd, 'body'),
    number: optStr(fd, 'number'),
    title: title.slice(0, 160),
    status: 'pending',
    issued_on: optStr(fd, 'issued_on'),
    expires_on: optStr(fd, 'expires_on'),
  });
  if (error) back(returnTo, { error: 'Could not add the certificate.' });
  back(returnTo, { ok: 'Certificate submitted. Plumbline will verify it.' });
}

export async function payWorker(fd: FormData) {
  const projectId = str(fd, 'project_id');
  const returnTo = `/app/work/${projectId}/wages`;
  const { supabase } = await requireUser();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  const { data: mine } = await supabase.rpc('my_team_projects');
  const lead = ((mine ?? []) as { project_id: string; role: string }[]).some((p) => p.project_id === projectId && ['engineer', 'inspector'].includes(p.role));
  if (!partnerId || !lead) back(returnTo, { error: 'Only the site lead can pay workers.' });

  const amount = num(fd, 'amount_ngn');
  if (amount == null || amount <= 0) back(returnTo, { error: 'Enter an amount to pay.' });
  // The balance is worked out here; the figure on the page is only for show.
  const [{ data: float }, { data: paid }] = await Promise.all([
    supabase.from('site_floats').select('funded_ngn').eq('project_id', projectId).maybeSingle(),
    supabase.from('worker_payments').select('amount_ngn').eq('project_id', projectId).eq('status', 'paid'),
  ]);
  const available = Number(float?.funded_ngn ?? 0) - (paid ?? []).reduce((s, p) => s + Number(p.amount_ngn), 0);
  if (amount! > available) back(returnTo, { error: 'That is more than the float balance. Ask the owner to top up.' });

  const { error } = await supabase.from('worker_payments').insert({
    project_id: projectId,
    worker_id: optStr(fd, 'worker_id'),
    worker_name: optStr(fd, 'worker_name'),
    trade: optStr(fd, 'trade'),
    days: num(fd, 'days'),
    amount_ngn: Math.round(amount!),
    method: str(fd, 'method') === 'cash' ? 'cash' : 'bank_transfer',
    status: 'paid',
    note: optStr(fd, 'note'),
  });
  if (error) back(returnTo, { error: 'Could not record the payment.' });
  back(returnTo, { ok: `Paid ₦${Math.round(amount!).toLocaleString('en-NG')} — recorded against the site float.` });
}

export async function addWorker(fd: FormData) {
  const projectId = str(fd, 'project_id');
  const returnTo = `/app/work/${projectId}/wages`;
  const { supabase } = await requireUser();
  const name = str(fd, 'name');
  if (!name) back(returnTo, { error: 'Enter the worker’s name.' });
  const { error } = await supabase.from('site_workers').insert({
    project_id: projectId,
    name: name.slice(0, 120),
    trade: optStr(fd, 'trade')?.slice(0, 60) ?? null,
    daily_rate_ngn: num(fd, 'daily_rate_ngn'),
    phone: optStr(fd, 'phone')?.slice(0, 40) ?? null,
    active: true,
  });
  if (error) back(returnTo, { error: 'Could not add the worker.' });
  back(returnTo, { ok: `${name} added to the site roster.` });
}

export async function requestFloatTopUp(fd: FormData) {
  const projectId = str(fd, 'project_id');
  const returnTo = `/app/work/${projectId}/wages`;
  const { supabase } = await requireUser();
  const amount = num(fd, 'amount_ngn');
  if (amount == null || amount <= 0) back(returnTo, { error: 'Enter how much to request.' });
  const { error } = await supabase.rpc('request_float_topup', { p_project_id: projectId, p_amount: Math.round(amount!) });
  if (error) back(returnTo, { error: error.message });
  back(returnTo, { ok: `Top-up request for ₦${Math.round(amount!).toLocaleString('en-NG')} sent to the owner’s Approvals page.` });
}

export async function updateLegal(fd: FormData) {
  const returnTo = str(fd, 'returnTo');
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('update_legal_matter', {
    p_id: str(fd, 'matter_id'),
    p_status: str(fd, 'status'),
    p_note: optStr(fd, 'note'),
    p_summary: optStr(fd, 'summary'),
  });
  if (error) back(returnTo, { error: error.message });
  back(returnTo, { ok: 'Matter updated. The owner can see it.' });
}
