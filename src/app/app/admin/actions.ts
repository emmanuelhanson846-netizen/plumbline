'use server';

import { redirect } from 'next/navigation';
import { staffAction } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { getContent } from '@/lib/content';
import { back, num, optStr, str } from '@/lib/actions';
import { lagosToIso } from '@/lib/consultations';

// ---------------------------------------------------------------- projects
export async function createProject(fd: FormData) {
  const returnTo = '/app/admin/projects/new';
  const { supabase, user } = await staffAction(returnTo, 'projects');

  const email = str(fd, 'customer_email').toLowerCase();
  const { data: customer } = await supabase.from('profiles').select('id, role').eq('email', email).maybeSingle();
  if (!customer) back(returnTo, { error: `No account found for ${email}. Ask the owner to sign up first.` });
  if (customer!.role !== 'customer') back(returnTo, { error: 'That account is not a customer account.' });

  const title = str(fd, 'title');
  if (!title) back(returnTo, { error: 'Give the project a title.' });
  const start = optStr(fd, 'start_date');
  const end = optStr(fd, 'target_completion');

  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      title,
      customer_id: customer!.id,
      project_manager_id: optStr(fd, 'project_manager_id'),
      service: str(fd, 'service') || 'milestone_plan',
      address: optStr(fd, 'address'),
      city: str(fd, 'city') || 'Uyo',
      state: str(fd, 'state') || 'Akwa Ibom',
      latitude: num(fd, 'latitude'),
      longitude: num(fd, 'longitude'),
      cover_image_url: optStr(fd, 'cover_image_url'),
      budget_ngn: num(fd, 'budget_ngn'),
      fee_ngn: num(fd, 'fee_ngn'),
      start_date: start,
      target_completion: end,
      contractor_name: optStr(fd, 'contractor_name'),
      contractor_phone: optStr(fd, 'contractor_phone'),
    })
    .select('id')
    .single();
  if (error || !project) back(returnTo, { error: 'Could not create the project.' });

  // Default stages, spread evenly between the start and target dates.
  if (fd.get('add_stages') === 'on') {
    const stages = (await getContent('checklists')).stages.map((s) => s.name);
    const s = start ? new Date(start).getTime() : null;
    const e = end ? new Date(end).getTime() : null;
    const slice = s && e && e > s ? (e - s) / stages.length : null;
    const day = (t: number) => new Date(t).toISOString().slice(0, 10);
    await supabase.from('milestones').insert(
      stages.map((name, i) => ({
        project_id: project!.id,
        name,
        sort_order: i + 1,
        start_date: slice ? day(s! + slice * i) : null,
        end_date: slice ? day(s! + slice * (i + 1) - 86_400_000) : null,
      })),
    );
  }
  await audit(supabase, user.id, 'project.created', `Created the project ${title}`, project!.id);
  redirect(`/app/projects/${project!.id}?ok=Project+created`);
}

// ---------------------------------------------------------------- leads
export async function updateLead(fd: FormData) {
  const returnTo = '/app/admin/leads';
  const { supabase, user } = await staffAction(returnTo, 'clients');
  if (!['new', 'contacted', 'qualified', 'won', 'lost'].includes(str(fd, 'status'))) back(returnTo, { error: 'Choose a valid stage.' });
  const when = lagosToIso(str(fd, 'consultation_at'));
  // Agreeing a time means someone has spoken to them.
  const status = when && str(fd, 'status') === 'new' ? 'contacted' : str(fd, 'status');
  const { data: lead, error } = await supabase
    .from('leads')
    .update({ status, estimated_value_ngn: num(fd, 'estimated_value_ngn'), consultation_at: when })
    .eq('id', str(fd, 'lead_id'))
    .select('full_name').single();
  if (error) back(returnTo, { error: 'Could not update the lead.' });
  await audit(supabase, user.id, 'lead.updated', `${lead?.full_name ?? 'Lead'} is now ${status}${when ? ', with a consultation time' : ''}`);
  back(returnTo, { ok: 'Saved.' });
}

// ---------------------------------------------------------------- equipment
export async function addEquipment(fd: FormData) {
  const returnTo = '/app/admin/equipment';
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const name = str(fd, 'name');
  if (!name) back(returnTo, { error: 'Enter the equipment name.' });
  const { error } = await supabase.from('equipment').insert({
    name,
    category: optStr(fd, 'category'),
    serial_no: optStr(fd, 'serial_no'),
    last_calibrated_on: optStr(fd, 'last_calibrated_on'),
    notes: optStr(fd, 'notes'),
  });
  if (error) back(returnTo, { error: 'Could not add the equipment.' });
  back(returnTo, { ok: 'Equipment added.' });
}

export async function updateEquipment(fd: FormData) {
  const returnTo = '/app/admin/equipment';
  const { supabase, user } = await staffAction(returnTo, 'projects');
  const status = str(fd, 'status');
  const { error } = await supabase
    .from('equipment')
    .update({
      status,
      assigned_to: status === 'in_use' ? optStr(fd, 'assigned_to') : null,
      project_id: status === 'in_use' ? optStr(fd, 'project_id') : null,
      ...(optStr(fd, 'last_calibrated_on') ? { last_calibrated_on: str(fd, 'last_calibrated_on') } : {}),
    })
    .eq('id', str(fd, 'equipment_id'));
  if (error) back(returnTo, { error: 'Could not update the equipment.' });
  back(returnTo, { ok: 'Equipment updated.' });
}

// ---------------------------------------------------------------- partners (verification)
export async function addPartner(fd: FormData) {
  const returnTo = '/app/admin/partners';
  const { supabase, user } = await staffAction(returnTo, 'professionals');
  const fullName = str(fd, 'full_name');
  if (!fullName) back(returnTo, { error: 'Enter the partner’s name.' });
  const { error } = await supabase.from('partners').insert({
    full_name: fullName,
    partner_type: str(fd, 'partner_type') || 'inspector',
    company: optStr(fd, 'company'),
    phone: optStr(fd, 'phone'),
    email: optStr(fd, 'email'),
    registration_body: optStr(fd, 'registration_body'),
    registration_number: optStr(fd, 'registration_number'),
    notes: optStr(fd, 'notes'),
  });
  if (error) back(returnTo, { error: 'Could not add the partner.' });
  back(returnTo, { ok: 'Partner added as pending verification.' });
}

export async function setPartnerStatus(fd: FormData) {
  const returnTo = '/app/admin/partners';
  const { supabase, user, profile } = await staffAction(returnTo, 'professionals');
  const status = str(fd, 'status');
  if (!['pending', 'verified', 'rejected', 'expired'].includes(status)) back(returnTo, { error: 'Choose a valid status.' });
  const nextReview = new Date();
  nextReview.setFullYear(nextReview.getFullYear() + 1);
  const { data: partner, error } = await supabase
    .from('partners')
    .update({
      status,
      verified_at: status === 'verified' ? new Date().toISOString() : null,
      next_review_on: status === 'verified' ? nextReview.toISOString().slice(0, 10) : null,
    })
    .eq('id', str(fd, 'partner_id'))
    .select('full_name, partner_type, profile_id')
    .single();
  if (error || !partner) back(returnTo, { error: 'Could not update the partner.' });

  await audit(supabase, user.id, `partner.${status}`, `Set ${partner!.full_name} to ${status}`);

  // An inspector with an account gets the inspector app while verified, and loses it otherwise.
  if (partner!.partner_type === 'inspector' && partner!.profile_id) {
    const { data: account } = await supabase.from('profiles').select('role').eq('id', partner!.profile_id).single();
    const target = status === 'verified' ? 'inspector' : status === 'pending' ? null : 'customer';
    const change = target && account && account.role !== target && ['customer', 'inspector'].includes(account.role);
    if (change) {
      if (profile.role !== 'admin') {
        back(returnTo, { ok: 'Status updated. An admin needs to set it too, to change this inspector’s app access.' });
      }
      const { error: roleError } = await supabase.from('profiles').update({ role: target }).eq('id', partner!.profile_id);
      if (roleError) back(returnTo, { error: 'Status updated, but app access could not be changed.' });
      back(returnTo, { ok: target === 'inspector' ? 'Verified. They now have the inspector app.' : 'Status updated and inspector app access removed.' });
    }
  }
  back(returnTo, { ok: 'Verification status updated.' });
}

// ---------------------------------------------------------------- ID checks
export async function reviewIdentityCheck(fd: FormData) {
  const returnTo = '/app/admin/identity';
  const { supabase, user } = await staffAction(returnTo, 'professionals');
  const decision = str(fd, 'decision');
  const { error } = await supabase.rpc('review_identity_check', {
    p_check_id: str(fd, 'check_id'),
    p_decision: decision,
    p_note: optStr(fd, 'note'),
  });
  if (error) back(returnTo, { error: error.message });
  await audit(supabase, user.id, 'identity.reviewed', `Decided an ID check: ${decision}`);
  back(returnTo, { ok: decision === 'verified' ? 'Identity confirmed. They can now use Plumbline.' : 'Marked as not verified. They can try again.' });
}

// ---------------------------------------------------------------- professional requests
export async function decideRequest(fd: FormData) {
  const returnTo = '/app/admin/requests';
  const { supabase, user } = await staffAction(returnTo, 'professionals');
  const decision = str(fd, 'decision');
  const { error } = await supabase.rpc('decide_professional_request', {
    p_id: str(fd, 'request_id'),
    p_decision: decision,
    p_independence: fd.get('independence') === 'yes',
    p_note: optStr(fd, 'note'),
  });
  if (error) back(returnTo, { error: error.message });
  await audit(supabase, user.id, `request.${decision}`, `A client's request for a professional was ${decision}`);
  back(returnTo, { ok: decision === 'confirmed' ? 'Confirmed. They’ve joined the project and a conversation is open with the owner.' : 'Request declined.' });
}
