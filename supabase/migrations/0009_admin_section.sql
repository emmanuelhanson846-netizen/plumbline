-- Plumbline: admin section.
--   * staff jobs (operations, reviewer, finance) with permissions checked here, not only in the app
--   * suspend accounts and professionals; two-step sign-in enforced in the database
--   * send a submitted report back, keeping the original version
--   * complaints, refunds, payouts, spot checks, evidence decisions, independence register
--   * editable website content, message templates, reminder log, system events, audit log
-- Run this before deploying the matching app version: the app reads the new profile columns.

-- ============================================================ 1. staff jobs and suspension
alter table public.profiles
  add column if not exists staff_role text check (staff_role in ('operations', 'reviewer', 'finance')),
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_reason text check (char_length(suspended_reason) <= 500);

alter table public.partners
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_reason text check (char_length(suspended_reason) <= 500);

-- False for a suspended account, and for a session that still owes its second sign-in step.
create or replace function public.is_active_account() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and suspended_at is null)
     and (
       coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
       or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified')
     )
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_active_account()
     and coalesce((select role in ('ops', 'admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_active_account()
     and coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- Keep in step with src/lib/permissions.ts.
create or replace function public.has_permission(p_permission text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() and (
    public.is_admin()
    or case coalesce((select staff_role from public.profiles where id = auth.uid()), 'operations')
         when 'operations' then p_permission in ('projects', 'schedule', 'review', 'professionals', 'clients', 'activity')
         when 'reviewer' then p_permission = 'review'
         when 'finance' then p_permission = 'finance'
         else false
       end)
$$;

-- People can edit their own profile, but not their staff job or suspension.
create or replace function public.protect_profile_admin_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- SQL editor or service role
  if (new.staff_role, new.suspended_at, new.suspended_reason)
     is distinct from (old.staff_role, old.suspended_at, old.suspended_reason) and not public.is_admin() then
    raise exception 'Only an admin can change staff roles or suspend accounts';
  end if;
  if new.id = auth.uid() and (new.role, new.staff_role, new.suspended_at) is distinct from (old.role, old.staff_role, old.suspended_at) then
    raise exception 'You can''t change your own access';
  end if;
  return new;
end $$;
create trigger profiles_protect_admin_fields before update on public.profiles
  for each row execute function public.protect_profile_admin_fields();

-- ============================================================ 2. new tables
alter table public.inspection_reports
  add column if not exists return_note text,
  add column if not exists returned_at timestamptz,
  add column if not exists return_count integer not null default 0;

create table public.report_revisions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.inspection_reports (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  checklist jsonb not null,
  defects jsonb not null default '[]'::jsonb,
  summary text,
  rating public.report_rating,
  report_hash text,
  submitted_at timestamptz,
  returned_by uuid references public.profiles (id),
  return_note text not null,
  returned_at timestamptz not null default now()
);

create table public.evidence_reviews (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null unique references public.media (id) on delete cascade,
  outcome text not null check (outcome in ('accepted', 'rejected')),
  note text check (char_length(note) <= 500),
  reviewed_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.inspector_ratings (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null unique references public.inspection_visits (id) on delete cascade,
  inspector_id uuid not null references public.profiles (id),
  stars smallint not null check (stars between 1 and 5),
  comment text check (char_length(comment) <= 500),
  rated_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.spot_checks (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.inspection_reports (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'passed', 'failed')),
  note text check (char_length(note) <= 1000),
  picked_by uuid default auth.uid() references public.profiles (id),
  checked_by uuid references public.profiles (id),
  checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.independence_declarations (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  contractor_name text not null check (char_length(contractor_name) between 2 and 160),
  has_link boolean not null,
  detail text check (char_length(detail) <= 1000),
  recorded_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create sequence public.complaint_number_seq start 1001;
create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('CMP-' || nextval('public.complaint_number_seq')::text),
  project_id uuid references public.projects (id) on delete set null,
  raised_by text not null check (char_length(raised_by) between 2 and 160),
  channel text not null default 'phone' check (channel in ('phone', 'whatsapp', 'email', 'portal', 'in_person')),
  category text not null default 'other' check (category in ('late_report', 'report_quality', 'conduct', 'billing', 'contractor_dispute', 'other')),
  subject text not null check (char_length(subject) between 3 and 160),
  detail text check (char_length(detail) <= 4000),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  assigned_to uuid references public.profiles (id),
  resolution text check (char_length(resolution) <= 2000),
  due_on date,
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (status <> 'resolved' or resolution is not null)
);
create table public.complaint_notes (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete restrict,
  project_id uuid not null references public.projects (id) on delete cascade,
  amount_ngn bigint not null check (amount_ngn > 0),
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'requested' check (status in ('requested', 'completed', 'declined')),
  provider_reference text check (char_length(provider_reference) <= 120),
  requested_by uuid default auth.uid() references public.profiles (id),
  completed_by uuid references public.profiles (id),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- What Plumbline owes professionals, and their withdrawals.
create table public.professional_earnings (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete restrict,
  profile_id uuid references public.profiles (id),
  project_id uuid references public.projects (id) on delete set null,
  project_title text,
  service text not null check (char_length(service) <= 160),
  amount_ngn bigint not null check (amount_ngn > 0),
  status text not null default 'pending' check (status in ('pending', 'available', 'paid')),
  earned_on date not null default current_date,
  paid_on date,
  created_at timestamptz not null default now()
);
create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  profile_id uuid references public.profiles (id),
  bank_name text not null,
  account_name text not null,
  account_number_masked text not null,
  is_default boolean not null default true
);
create table public.professional_withdrawals (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete restrict,
  profile_id uuid references public.profiles (id),
  amount_ngn bigint not null check (amount_ngn >= 5000),
  status text not null default 'processing' check (status in ('processing', 'paid', 'failed')),
  method text not null default 'bank_transfer',
  destination text,
  reference text not null unique default ('PLW-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  requested_at timestamptz not null default now(),
  settled_at timestamptz,
  settled_by uuid references public.profiles (id),
  note text check (char_length(note) <= 300)
);
create table public.professional_certificates (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  profile_id uuid references public.profiles (id),
  kind text not null default 'other',
  body text,
  number text,
  title text not null check (char_length(title) <= 160),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  issued_on date,
  expires_on date,
  file_path text,
  uploaded_at timestamptz not null default now()
);

create table public.site_content (
  key text primary key check (key in ('services', 'faq', 'site', 'checklists')),
  value jsonb not null,
  updated_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz not null default now()
);
create table public.message_templates (
  key text primary key,
  subject text check (char_length(subject) <= 160),
  body text not null check (char_length(body) between 1 and 2000),
  updated_at timestamptz not null default now()
);
create table public.reminder_log (
  id uuid primary key default gen_random_uuid(),
  reminder_key text not null unique,
  channel text not null check (channel in ('whatsapp', 'email', 'phone')),
  sent_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create table public.system_events (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  level text not null default 'error' check (level in ('info', 'warning', 'error')),
  message text not null,
  created_at timestamptz not null default now()
);
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null default auth.uid() references public.profiles (id),
  action text not null,
  summary text not null check (char_length(summary) <= 500),
  project_id uuid references public.projects (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.audit_log (created_at desc);
create index on public.complaints (status, created_at desc);
create index on public.professional_earnings (partner_id);
create index on public.professional_withdrawals (partner_id, status);

-- ============================================================ 3. row-level security: new tables
do $$
declare t text;
begin
  foreach t in array array['report_revisions', 'evidence_reviews', 'inspector_ratings', 'spot_checks', 'independence_declarations',
    'complaints', 'complaint_notes', 'refunds', 'professional_earnings', 'bank_accounts', 'professional_withdrawals',
    'professional_certificates', 'site_content', 'message_templates', 'reminder_log', 'system_events', 'audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- Any staff member may read these records; section 4 and the policies below control changes.
  foreach t in array array['report_revisions', 'evidence_reviews', 'inspector_ratings', 'spot_checks', 'independence_declarations',
    'complaints', 'complaint_notes', 'refunds', 'professional_earnings', 'bank_accounts', 'professional_withdrawals',
    'professional_certificates', 'message_templates', 'reminder_log'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_staff())', t || '_staff_read', t);
  end loop;
end $$;

create policy evidence_reviews_insert on public.evidence_reviews for insert to authenticated with check (public.has_permission('review') and reviewed_by = auth.uid());
create policy evidence_reviews_update on public.evidence_reviews for update to authenticated using (public.has_permission('review')) with check (reviewed_by = auth.uid());
create policy spot_checks_insert on public.spot_checks for insert to authenticated with check (public.has_permission('review'));
create policy spot_checks_update on public.spot_checks for update to authenticated using (public.has_permission('review')) with check (public.has_permission('review'));
create policy independence_insert on public.independence_declarations for insert to authenticated
  with check (public.has_permission('professionals') or public.has_permission('projects'));
create policy complaints_insert on public.complaints for insert to authenticated with check (public.has_permission('clients'));
create policy complaints_update on public.complaints for update to authenticated
  using (public.has_permission('clients') or (public.is_staff() and assigned_to = auth.uid()))
  with check (public.has_permission('clients') or (public.is_staff() and assigned_to = auth.uid()));
create policy complaint_notes_insert on public.complaint_notes for insert to authenticated
  with check (public.is_staff() and author_id = auth.uid());
create policy refunds_insert on public.refunds for insert to authenticated with check (public.has_permission('finance') and status = 'requested');
create policy refunds_update on public.refunds for update to authenticated using (public.has_permission('finance')) with check (public.has_permission('finance'));
create policy earnings_write on public.professional_earnings for all to authenticated
  using (public.has_permission('finance')) with check (public.has_permission('finance'));
create policy withdrawals_update on public.professional_withdrawals for update to authenticated
  using (public.has_permission('finance')) with check (public.has_permission('finance'));
create policy certificates_update on public.professional_certificates for update to authenticated
  using (public.has_permission('professionals')) with check (public.has_permission('professionals'));
create policy content_public_read on public.site_content for select to anon, authenticated using (true);
create policy content_write on public.site_content for all to authenticated
  using (public.has_permission('settings')) with check (public.has_permission('settings'));
create policy templates_write on public.message_templates for all to authenticated
  using (public.has_permission('settings')) with check (public.has_permission('settings'));
create policy reminder_insert on public.reminder_log for insert to authenticated with check (public.has_permission('clients') and sent_by = auth.uid());
create policy events_read on public.system_events for select to authenticated using (public.has_permission('settings'));
-- The audit log can be added to, never changed or deleted.
create policy audit_read on public.audit_log for select to authenticated using (public.has_permission('activity'));
create policy audit_insert on public.audit_log for insert to authenticated with check (public.is_staff() and actor_id = auth.uid());

-- Professionals see their own money and certificates.
create policy earnings_own on public.professional_earnings for select to authenticated using (partner_id = public.my_partner_id());
create policy withdrawals_own on public.professional_withdrawals for select to authenticated using (partner_id = public.my_partner_id());
create policy withdrawals_request on public.professional_withdrawals for insert to authenticated with check (partner_id = public.my_partner_id());
create policy bank_own on public.bank_accounts for select to authenticated using (partner_id = public.my_partner_id());
create policy certificates_own on public.professional_certificates for select to authenticated using (partner_id = public.my_partner_id());
create policy certificates_add on public.professional_certificates for insert to authenticated
  with check (partner_id = public.my_partner_id() and status = 'pending');

-- Owners rate the visit once its report is released.
create policy ratings_own_read on public.inspector_ratings for select to authenticated using (rated_by = auth.uid());
create policy ratings_insert on public.inspector_ratings for insert to authenticated
  with check (rated_by = auth.uid() and exists (
    select 1 from public.inspection_visits v
    join public.inspection_reports r on r.visit_id = v.id
    where v.id = visit_id and v.inspector_id = inspector_ratings.inspector_id
      and r.released_at is not null and public.is_project_customer(v.project_id)));

-- Whatever the browser sends, a withdrawal can't be more than the cleared balance.
create or replace function public.prepare_withdrawal() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_balance bigint; b public.bank_accounts; pt public.partners;
begin
  select * into pt from public.partners where id = new.partner_id for update; -- one request at a time
  if pt.status is distinct from 'verified' or pt.suspended_at is not null then raise exception 'Only verified professionals can withdraw'; end if;
  select coalesce((select sum(amount_ngn) from public.professional_earnings where partner_id = new.partner_id and status in ('available', 'paid')), 0)
       - coalesce((select sum(amount_ngn) from public.professional_withdrawals where partner_id = new.partner_id and status in ('processing', 'paid')), 0)
    into v_balance;
  if new.amount_ngn > v_balance then raise exception 'That is more than your available balance'; end if;
  select * into b from public.bank_accounts where partner_id = new.partner_id and is_default limit 1;
  if b.id is null then raise exception 'Add a bank account first'; end if;
  new.profile_id := pt.profile_id;
  new.status := 'processing'; new.settled_at := null; new.settled_by := null; new.note := null;
  new.requested_at := now();
  new.destination := b.bank_name || ' ' || b.account_number_masked;
  return new;
end $$;
create trigger withdrawals_prepare before insert on public.professional_withdrawals
  for each row execute function public.prepare_withdrawal();

-- Refunds can't add up to more than was paid.
create or replace function public.check_refund() returns trigger
language plpgsql security definer set search_path = public as $$
declare i public.invoices; v_other bigint;
begin
  select * into i from public.invoices where id = new.invoice_id for update;
  if i.status <> 'paid' then raise exception 'Only a paid invoice can be refunded'; end if;
  select coalesce(sum(amount_ngn), 0) into v_other from public.refunds
   where invoice_id = new.invoice_id and status <> 'declined' and id <> new.id;
  if new.status <> 'declined' and v_other + new.amount_ngn > i.amount_ngn then raise exception 'Refunds would be more than the invoice'; end if;
  new.project_id := i.project_id;
  return new;
end $$;
create trigger refunds_check before insert or update on public.refunds for each row execute function public.check_refund();

-- ============================================================ 4. permissions on the existing tables
drop policy partners_staff on public.partners;
create policy partners_staff_read on public.partners for select to authenticated using (public.is_staff());
create policy partners_staff_write on public.partners for all to authenticated
  using (public.has_permission('professionals')) with check (public.has_permission('professionals'));

drop policy projects_staff_insert on public.projects;
drop policy projects_staff_update on public.projects;
drop policy projects_staff_delete on public.projects;
create policy projects_staff_insert on public.projects for insert to authenticated with check (public.has_permission('projects'));
create policy projects_staff_update on public.projects for update to authenticated using (public.has_permission('projects')) with check (public.has_permission('projects'));
create policy projects_staff_delete on public.projects for delete to authenticated using (public.is_admin());

drop policy milestones_staff_write on public.milestones;
create policy milestones_staff_write on public.milestones for all to authenticated
  using (public.has_permission('projects')) with check (public.has_permission('projects'));

drop policy visits_staff_write on public.inspection_visits;
create policy visits_staff_write on public.inspection_visits for all to authenticated
  using (public.has_permission('schedule')) with check (public.has_permission('schedule'));

drop policy defects_staff_update on public.defects;
create policy defects_staff_update on public.defects for update to authenticated
  using (public.has_permission('review')) with check (public.has_permission('review'));
drop policy safety_staff_update on public.safety_observations;
create policy safety_staff_update on public.safety_observations for update to authenticated
  using (public.has_permission('review')) with check (public.has_permission('review'));

drop policy invoices_staff_write on public.invoices;
create policy invoices_staff_write on public.invoices for all to authenticated
  using (public.has_permission('finance')) with check (public.has_permission('finance'));

drop policy approvals_staff_write on public.approvals;
create policy approvals_staff_write on public.approvals for all to authenticated
  using (public.has_permission('projects')) with check (public.has_permission('projects'));

drop policy equipment_staff_write on public.equipment;
create policy equipment_staff_write on public.equipment for all to authenticated
  using (public.has_permission('projects')) with check (public.has_permission('projects'));

drop policy leads_staff_update on public.leads;
drop policy leads_staff_delete on public.leads;
create policy leads_staff_update on public.leads for update to authenticated using (public.has_permission('clients')) with check (public.has_permission('clients'));
create policy leads_staff_delete on public.leads for delete to authenticated using (public.has_permission('clients'));

drop policy team_staff_delete on public.project_team;
create policy team_staff_delete on public.project_team for delete to authenticated using (public.has_permission('projects'));

-- The functions staff call keep their old body and gain a permission check in front.
alter function public.release_report(uuid) rename to _release_report;
alter function public.review_identity_check(uuid, text, text) rename to _review_identity_check;
alter function public.decide_professional_request(uuid, text, boolean, text) rename to _decide_professional_request;
revoke all on function public._release_report(uuid), public._review_identity_check(uuid, text, text),
  public._decide_professional_request(uuid, text, boolean, text) from public, anon, authenticated;

create function public.release_report(p_report_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('review') then raise exception 'Only a reviewer can release reports'; end if;
  perform public._release_report(p_report_id);
end $$;

create function public.review_identity_check(p_check_id uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('professionals') then raise exception 'Only operations can review ID checks'; end if;
  perform public._review_identity_check(p_check_id, p_decision, p_note);
end $$;

create function public.decide_professional_request(p_id uuid, p_decision text, p_independence boolean default false, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.professional_requests; v_contractor text;
begin
  if not public.has_permission('professionals') then raise exception 'Only operations can confirm requests'; end if;
  select * into r from public.professional_requests where id = p_id;
  select contractor_name into v_contractor from public.projects where id = r.project_id;
  if p_decision = 'confirmed' then
    if exists (select 1 from public.partners where id = r.partner_id and suspended_at is not null) then
      raise exception 'This professional is suspended';
    end if;
    if v_contractor is not null and exists (
      select 1 from public.independence_declarations d
      where d.partner_id = r.partner_id and d.has_link and lower(trim(d.contractor_name)) = lower(trim(v_contractor))) then
      raise exception 'The independence register shows a link between this professional and the contractor';
    end if;
  end if;
  perform public._decide_professional_request(p_id, p_decision, p_independence, p_note);
  if p_decision = 'confirmed' and p_independence and v_contractor is not null then
    insert into public.independence_declarations (partner_id, project_id, contractor_name, has_link)
    values (r.partner_id, r.project_id, v_contractor, false);
  end if;
end $$;

-- Clients can't find or request a suspended professional.
create or replace function public.list_professionals(p_type text default null)
returns table (
  partner_id uuid, full_name text, partner_type text, company text, registration_body text,
  verified_since timestamptz, avatar_url text, headline text, bio text, city text,
  years_experience integer, rate_ngn bigint, rate_unit text, services text[], work_days smallint[],
  next_available date, accepting_work boolean
)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.partner_type::text, p.company, p.registration_body, p.verified_at,
         pr.avatar_url, l.headline, l.bio, coalesce(l.city, p.city), p.years_experience,
         l.rate_ngn, l.rate_unit, l.services, l.work_days,
         greatest(coalesce(l.next_available, current_date), current_date), l.accepting_work
  from public.partners p
  join public.professional_listings l on l.partner_id = p.id
  join public.profiles pr on pr.id = p.profile_id
  where public.is_active_account()
    and p.status = 'verified' and p.suspended_at is null and pr.suspended_at is null
    and p.partner_type in ('inspector', 'engineer', 'lawyer', 'architect')
    and l.rate_ngn is not null
    and (p_type is null or p.partner_type::text = p_type)
  order by l.accepting_work desc, l.next_available nulls last, p.full_name
$$;

create or replace function public.block_suspended_partner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.partners where id = new.partner_id and suspended_at is not null) then
    raise exception 'This professional isn''t available';
  end if;
  return new;
end $$;
create trigger requests_block_suspended before insert on public.professional_requests
  for each row execute function public.block_suspended_partner();

-- ============================================================ 5. send a report back
-- The submitted version, its fingerprint and its defects are copied to report_revisions first,
-- so reopening a report never hides what was originally sent. Photos still can't be changed.
create or replace function public.lock_submitted_report() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'submitted' then raise exception 'Submitted reports cannot be deleted'; end if;
    return old;
  end if;
  if old.status = 'submitted' and coalesce(current_setting('plumbline.reopen_report', true), '') <> old.id::text then
    if (to_jsonb(new) - 'released_at' - 'reviewed_by' - 'updated_at')
       is distinct from (to_jsonb(old) - 'released_at' - 'reviewed_by' - 'updated_at') then
      raise exception 'This report is locked. Add an addendum instead.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

create function public.send_back_report(p_report_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.inspection_reports; v_note text := left(nullif(trim(p_note), ''), 1000);
begin
  if not public.has_permission('review') then raise exception 'Only reviewers can send a report back'; end if;
  if v_note is null then raise exception 'Say what the inspector needs to fix'; end if;
  select * into r from public.inspection_reports where id = p_report_id for update;
  if r.id is null or r.status <> 'submitted' or r.released_at is not null then
    raise exception 'Only a report that is waiting for review can be sent back';
  end if;
  insert into public.report_revisions (report_id, project_id, checklist, defects, summary, rating, report_hash, submitted_at, returned_by, return_note)
  values (r.id, r.project_id, r.checklist,
          coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at) from public.defects d where d.report_id = r.id), '[]'::jsonb),
          r.summary, r.rating, r.report_hash, r.submitted_at, auth.uid(), v_note);
  perform set_config('plumbline.reopen_report', r.id::text, true);
  update public.inspection_reports
     set status = 'draft', submitted_at = null, report_hash = null, return_note = v_note, returned_at = now(), return_count = return_count + 1
   where id = r.id;
  perform set_config('plumbline.reopen_report', '', true);
  update public.inspection_visits set status = 'in_progress' where id = r.visit_id;
  insert into public.activity (project_id, actor_id, kind, message, visible_to_customer)
  values (r.project_id, auth.uid(), 'report_returned', 'Inspection report sent back to the inspector', false);
end $$;

-- ============================================================ 6. suspended accounts lose access everywhere
-- Restrictive policies are ANDed with the rest, so this also covers sessions that are still
-- signed in, and sessions that skipped the second sign-in step. Profiles stay readable so the
-- app can explain what happened.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename not in ('profiles', 'site_content', 'leads') loop
    execute format('create policy active_account_only on public.%I as restrictive for all to authenticated using (public.is_active_account()) with check (public.is_active_account())', t);
  end loop;
end $$;

-- ============================================================ 7. grants
revoke all on function public.release_report(uuid), public.send_back_report(uuid, text), public.review_identity_check(uuid, text, text),
  public.decide_professional_request(uuid, text, boolean, text), public.has_permission(text), public.is_active_account() from public, anon;
grant execute on function public.release_report(uuid), public.send_back_report(uuid, text), public.review_identity_check(uuid, text, text),
  public.decide_professional_request(uuid, text, boolean, text), public.has_permission(text), public.is_active_account() to authenticated;
