-- Plumbline: core schema, helper functions and integrity triggers.
-- Run in order: 0001_schema.sql, 0002_rls.sql, 0003_storage.sql

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- enums
create type public.user_role as enum ('customer', 'inspector', 'ops', 'admin');
create type public.project_status as enum ('active', 'on_hold', 'completed', 'cancelled');
create type public.service_type as enum ('single_visit', 'milestone_plan', 'land_check', 'managed');
create type public.milestone_status as enum ('not_started', 'in_progress', 'completed', 'delayed');
create type public.visit_status as enum ('scheduled', 'in_progress', 'submitted', 'released', 'cancelled');
create type public.report_status as enum ('draft', 'submitted');
create type public.report_rating as enum ('on_track', 'minor_issues', 'major_issues', 'urgent');
create type public.severity as enum ('minor', 'major', 'urgent');
create type public.defect_status as enum ('open', 'fixed', 'verified');
create type public.media_source as enum ('in_app', 'supporting');
create type public.doc_category as enum ('drawing', 'title', 'contract', 'permit', 'receipt', 'report', 'other');
create type public.expense_category as enum ('materials', 'labour', 'professional', 'permits', 'transport', 'other');
create type public.invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'cancelled');
create type public.approval_kind as enum ('payment_request', 'variation', 'milestone_signoff', 'drawing', 'other');
create type public.approval_status as enum ('pending', 'approved', 'rejected');
create type public.equipment_status as enum ('available', 'in_use', 'maintenance', 'retired');
create type public.safety_level as enum ('low', 'medium', 'high');
create type public.open_closed as enum ('open', 'closed');
create type public.lead_status as enum ('new', 'contacted', 'qualified', 'won', 'lost');
create type public.partner_type as enum ('inspector', 'lawyer', 'architect', 'engineer', 'quantity_surveyor', 'contractor', 'other');
create type public.verification_status as enum ('pending', 'verified', 'rejected', 'expired');

create sequence public.project_code_seq start 1001;
create sequence public.invoice_number_seq start 1001;

-- ---------------------------------------------------------------- tables
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  phone text,
  role public.user_role not null default 'customer',
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  full_name text not null,
  partner_type public.partner_type not null,
  company text,
  phone text,
  email text,
  registration_body text,
  registration_number text,
  status public.verification_status not null default 'pending',
  verified_at timestamptz,
  next_review_on date,
  notes text,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('PL-' || nextval('public.project_code_seq')::text),
  title text not null,
  customer_id uuid not null references public.profiles (id),
  project_manager_id uuid references public.profiles (id),
  service public.service_type not null default 'milestone_plan',
  status public.project_status not null default 'active',
  address text,
  city text not null default 'Uyo',
  state text not null default 'Akwa Ibom',
  latitude double precision,
  longitude double precision,
  cover_image_url text,
  budget_ngn bigint check (budget_ngn is null or budget_ngn >= 0),
  fee_ngn bigint check (fee_ngn is null or fee_ngn >= 0),
  start_date date,
  target_completion date,
  contractor_name text,
  contractor_phone text,
  created_at timestamptz not null default now()
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  start_date date,
  end_date date,
  progress int not null default 0 check (progress between 0 and 100),
  status public.milestone_status not null default 'not_started'
);

create table public.inspection_visits (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid references public.milestones (id) on delete set null,
  inspector_id uuid not null references public.profiles (id),
  scheduled_for timestamptz not null,
  status public.visit_status not null default 'scheduled',
  conflict_declared boolean not null default false,
  conflict_declared_at timestamptz,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.inspection_reports (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null unique references public.inspection_visits (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  checklist jsonb not null default '[]'::jsonb,
  summary text,
  rating public.report_rating,
  status public.report_status not null default 'draft',
  submitted_at timestamptz,
  report_hash text,
  released_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.report_addenda (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.inspection_reports (id) on delete cascade,
  author_id uuid not null references public.profiles (id) default auth.uid(),
  body text not null check (length(body) > 0),
  created_at timestamptz not null default now()
);

create table public.defects (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.inspection_reports (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  detail text,
  severity public.severity not null default 'minor',
  status public.defect_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  visit_id uuid references public.inspection_visits (id) on delete set null,
  report_id uuid references public.inspection_reports (id) on delete set null,
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  sha256 text not null,
  source public.media_source not null,
  device_captured_at timestamptz,
  uploaded_at timestamptz not null default now(),   -- server time, never client time
  latitude double precision,
  longitude double precision,
  accuracy_m double precision,
  distance_from_site_m double precision,
  off_site boolean not null default false,
  caption text,
  uploaded_by uuid not null references public.profiles (id)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  category public.doc_category not null default 'other',
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  sha256 text not null,
  uploaded_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  description text not null,
  category public.expense_category not null default 'materials',
  amount_ngn bigint not null check (amount_ngn >= 0),
  incurred_on date not null default current_date,
  recorded_by uuid not null references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  number text not null unique default ('INV-' || nextval('public.invoice_number_seq')::text),
  description text not null,
  amount_ngn bigint not null check (amount_ngn >= 0),
  status public.invoice_status not null default 'draft',
  issued_on date not null default current_date,
  due_on date,
  paid_on date,
  created_at timestamptz not null default now()
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  kind public.approval_kind not null default 'payment_request',
  description text,
  amount_ngn bigint check (amount_ngn is null or amount_ngn >= 0),
  requested_by_name text,
  created_by uuid references public.profiles (id) default auth.uid(),
  status public.approval_status not null default 'pending',
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now()
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  material text not null,
  unit text not null,
  qty_invoiced numeric not null default 0,
  qty_delivered numeric not null default 0,
  qty_used numeric not null default 0,
  last_checked_at timestamptz not null default now(),
  checked_by uuid references public.profiles (id) default auth.uid(),
  notes text,
  created_at timestamptz not null default now()
);

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  serial_no text,
  status public.equipment_status not null default 'available',
  assigned_to uuid references public.profiles (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  last_calibrated_on date,
  notes text,
  created_at timestamptz not null default now()
);

create table public.safety_observations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  visit_id uuid references public.inspection_visits (id) on delete set null,
  title text not null,
  detail text,
  level public.safety_level not null default 'medium',
  status public.open_closed not null default 'open',
  observed_at timestamptz not null default now(),
  reported_by uuid not null references public.profiles (id) default auth.uid(),
  closed_at timestamptz
);

create table public.activity (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  kind text not null,
  message text not null,
  visible_to_customer boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(full_name) between 2 and 120),
  email text check (email is null or length(email) <= 200),
  phone text check (phone is null or length(phone) <= 40),
  country text,
  project_location text,
  service_interest text,
  budget_range text,
  message text check (message is null or length(message) <= 2000),
  source text,
  status public.lead_status not null default 'new',
  estimated_value_ngn bigint,
  created_at timestamptz not null default now()
);

create index on public.projects (customer_id);
create index on public.milestones (project_id, sort_order);
create index on public.inspection_visits (project_id);
create index on public.inspection_visits (inspector_id, scheduled_for);
create index on public.inspection_reports (project_id);
create index on public.defects (report_id);
create index on public.media (project_id);
create index on public.media (report_id);
create index on public.documents (project_id);
create index on public.expenses (project_id);
create index on public.invoices (project_id);
create index on public.approvals (project_id);
create index on public.inventory_items (project_id);
create index on public.safety_observations (project_id);
create index on public.activity (project_id, created_at desc);
create index on public.leads (status, created_at desc);

-- ---------------------------------------------------------------- helper functions
-- SECURITY DEFINER so they can be used inside RLS policies without recursion.
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('ops', 'admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_project_customer(p_project_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.projects where id = p_project_id and customer_id = auth.uid())
$$;

create or replace function public.is_project_inspector(p_project_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.inspection_visits
    where project_id = p_project_id and inspector_id = auth.uid() and status <> 'cancelled'
  )
$$;

create or replace function public.can_view_project(p_project_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff()
      or exists (
        select 1 from public.projects
        where id = p_project_id and (customer_id = auth.uid() or project_manager_id = auth.uid())
      )
      or public.is_project_inspector(p_project_id)
$$;

-- Customers only see a report after operations has reviewed and released it.
create or replace function public.can_view_report(p_report_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.inspection_reports r
    join public.inspection_visits v on v.id = r.visit_id
    where r.id = p_report_id
      and (
        public.is_staff()
        or v.inspector_id = auth.uid()
        or (r.released_at is not null and public.is_project_customer(r.project_id))
      )
  )
$$;

create or replace function public.is_released_visit(p_visit_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.inspection_reports where visit_id = p_visit_id and released_at is not null
  )
$$;

create or replace function public.can_see_profile(p_profile_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_profile_id = auth.uid()
      or public.is_staff()
      -- everyone signed in can see Plumbline staff contacts
      or exists (select 1 from public.profiles where id = p_profile_id and role in ('ops', 'admin'))
      -- customers can see inspectors and project managers on their projects
      or exists (
        select 1 from public.projects p
        where p.customer_id = auth.uid()
          and (
            p.project_manager_id = p_profile_id
            or exists (select 1 from public.inspection_visits v where v.project_id = p.id and v.inspector_id = p_profile_id)
          )
      )
      -- inspectors can see the customer name on projects they inspect
      or exists (
        select 1 from public.projects p
        join public.inspection_visits v on v.project_id = p.id
        where v.inspector_id = auth.uid() and p.customer_id = p_profile_id
      )
$$;

-- ---------------------------------------------------------------- new users get a customer profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'phone'
  );
  return new;  -- role is always 'customer'; only an admin can promote
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null for the SQL editor / service role, which may set roles.
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only an admin can change roles';
  end if;
  return new;
end $$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------- evidence integrity
-- A submitted report is locked. Only review fields may change; corrections go in addenda.
create or replace function public.lock_submitted_report() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'submitted' then
      raise exception 'Submitted reports cannot be deleted';
    end if;
    return old;
  end if;
  if old.status = 'submitted' then
    if (to_jsonb(new) - 'released_at' - 'reviewed_by' - 'updated_at')
       is distinct from (to_jsonb(old) - 'released_at' - 'reviewed_by' - 'updated_at') then
      raise exception 'This report is locked. Add an addendum instead.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger inspection_reports_lock
  before update or delete on public.inspection_reports
  for each row execute function public.lock_submitted_report();

create or replace function public.lock_defects_of_submitted_report() returns trigger
language plpgsql as $$
declare
  v_status public.report_status;
begin
  select status into v_status from public.inspection_reports
  where id = coalesce(new.report_id, old.report_id);
  if v_status = 'submitted' then
    if tg_op in ('INSERT', 'DELETE') then
      raise exception 'Report is locked. Add an addendum instead.';
    end if;
    if new.title is distinct from old.title or new.detail is distinct from old.detail
       or new.severity is distinct from old.severity or new.report_id is distinct from old.report_id then
      raise exception 'Defect details are locked. Only the status can change.';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger defects_lock
  before insert or update or delete on public.defects
  for each row execute function public.lock_defects_of_submitted_report();

-- Evidence files are write-once: no edits, no deletes, and nothing added to a locked report.
create or replace function public.media_write_once() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.report_id is not null and exists (
      select 1 from public.inspection_reports where id = new.report_id and status = 'submitted'
    ) then
      raise exception 'Report is locked. Evidence cannot be added.';
    end if;
    new.uploaded_at := now();
    return new;
  end if;
  raise exception 'Evidence records cannot be changed or deleted';
end $$;

create trigger media_write_once
  before insert or update or delete on public.media
  for each row execute function public.media_write_once();

create or replace function public.addenda_write_once() returns trigger
language plpgsql as $$
begin
  raise exception 'Addenda cannot be changed or deleted';
end $$;

create trigger report_addenda_write_once
  before update or delete on public.report_addenda
  for each row execute function public.addenda_write_once();

-- ---------------------------------------------------------------- workflow functions (called with supabase.rpc)
create or replace function public.declare_conflict(p_visit_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.inspection_visits
  set conflict_declared = true,
      conflict_declared_at = now(),
      status = case when status = 'scheduled' then 'in_progress'::public.visit_status else status end
  where id = p_visit_id and inspector_id = auth.uid() and status in ('scheduled', 'in_progress');
  if not found then
    raise exception 'Visit not found or not assigned to you';
  end if;
end $$;

create or replace function public.submit_report(p_report_id uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  r public.inspection_reports;
  v public.inspection_visits;
  h text;
begin
  select * into r from public.inspection_reports where id = p_report_id for update;
  if not found then raise exception 'Report not found'; end if;
  select * into v from public.inspection_visits where id = r.visit_id;
  if v.inspector_id is distinct from auth.uid() then
    raise exception 'Only the assigned inspector can submit this report';
  end if;
  if r.status = 'submitted' then raise exception 'Report already submitted'; end if;
  if not v.conflict_declared then raise exception 'Conflict-of-interest declaration is required'; end if;
  if r.rating is null then raise exception 'Choose an overall rating before submitting'; end if;
  if not exists (select 1 from public.media where report_id = r.id and source = 'in_app') then
    raise exception 'At least one in-app photo is required';
  end if;

  -- Fingerprint of the whole report: checklist, summary, rating, every evidence hash and every defect.
  h := encode(extensions.digest(
         coalesce(r.checklist::text, '') || '|' ||
         coalesce(r.summary, '') || '|' ||
         coalesce(r.rating::text, '') || '|' ||
         coalesce((select string_agg(sha256, ',' order by uploaded_at, id) from public.media where report_id = r.id), '') || '|' ||
         coalesce((select string_agg(title || ':' || severity::text, ',' order by created_at, id) from public.defects where report_id = r.id), ''),
       'sha256'), 'hex');

  update public.inspection_reports
  set status = 'submitted', submitted_at = now(), report_hash = h
  where id = r.id;
  update public.inspection_visits set status = 'submitted' where id = v.id;
  return h;
end $$;

create or replace function public.release_report(p_report_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Only operations can release reports'; end if;
  update public.inspection_reports
  set released_at = now(), reviewed_by = auth.uid()
  where id = p_report_id and status = 'submitted' and released_at is null;
  if not found then raise exception 'Report is not awaiting release'; end if;
  update public.inspection_visits v set status = 'released'
  from public.inspection_reports r where r.id = p_report_id and v.id = r.visit_id;
end $$;

create or replace function public.decide_approval(p_approval_id uuid, p_decision public.approval_status, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  a public.approvals;
begin
  if p_decision = 'pending' then raise exception 'Choose approve or reject'; end if;
  select * into a from public.approvals where id = p_approval_id for update;
  if not found then raise exception 'Approval not found'; end if;
  if not public.is_project_customer(a.project_id) then
    raise exception 'Only the project owner can decide this';
  end if;
  if a.status <> 'pending' then raise exception 'This has already been decided'; end if;
  update public.approvals
  set status = p_decision, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(trim(p_note), '')
  where id = a.id;
end $$;

-- ---------------------------------------------------------------- activity feed
create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_msg text;
  v_visible boolean := true;
begin
  if tg_table_name = 'inspection_reports' then
    if old.status = 'draft' and new.status = 'submitted' then
      v_kind := 'report_submitted'; v_msg := 'Inspection report submitted for review'; v_visible := false;
    elsif old.released_at is null and new.released_at is not null then
      v_kind := 'report_released'; v_msg := 'New inspection report available';
    else
      return new;
    end if;
  elsif tg_table_name = 'approvals' then
    if tg_op = 'INSERT' then
      v_kind := 'approval_requested'; v_msg := 'Approval requested: ' || new.title;
    elsif old.status = 'pending' and new.status <> 'pending' then
      v_kind := 'approval_' || new.status::text; v_msg := 'Approval ' || new.status::text || ': ' || new.title;
    else
      return new;
    end if;
  elsif tg_table_name = 'expenses' then
    v_kind := 'expense_added'; v_msg := 'Expense recorded: ' || new.description;
  elsif tg_table_name = 'invoices' then
    if tg_op = 'INSERT' then
      v_kind := 'invoice_created'; v_msg := 'Invoice ' || new.number || ' created'; v_visible := new.status <> 'draft';
    elsif old.status <> 'paid' and new.status = 'paid' then
      v_kind := 'invoice_paid'; v_msg := 'Invoice ' || new.number || ' paid';
    elsif old.status = 'draft' and new.status = 'sent' then
      v_kind := 'invoice_sent'; v_msg := 'Invoice ' || new.number || ' issued';
    else
      return new;
    end if;
  elsif tg_table_name = 'defects' then
    v_kind := 'defect_logged'; v_msg := 'Defect logged (' || new.severity::text || '): ' || new.title; v_visible := false;
  elsif tg_table_name = 'safety_observations' then
    v_kind := 'safety_logged'; v_msg := 'Safety observation: ' || new.title; v_visible := new.visit_id is null;
  elsif tg_table_name = 'milestones' then
    if old.status is distinct from new.status then
      v_kind := 'milestone_' || new.status::text;
      v_msg := 'Stage "' || new.name || '" is now ' || replace(new.status::text, '_', ' ');
    else
      return new;
    end if;
  elsif tg_table_name = 'documents' then
    v_kind := 'document_added'; v_msg := 'Document added: ' || new.name;
  elsif tg_table_name = 'inspection_visits' then
    v_kind := 'visit_scheduled';
    v_msg := 'Inspection visit scheduled for ' || to_char(new.scheduled_for at time zone 'Africa/Lagos', 'DD Mon YYYY, HH24:MI');
  else
    return new;
  end if;

  insert into public.activity (project_id, actor_id, kind, message, visible_to_customer)
  values (new.project_id, auth.uid(), v_kind, v_msg, v_visible);
  return new;
end $$;

create trigger activity_reports after update on public.inspection_reports for each row execute function public.log_activity();
create trigger activity_approvals after insert or update on public.approvals for each row execute function public.log_activity();
create trigger activity_expenses after insert on public.expenses for each row execute function public.log_activity();
create trigger activity_invoices after insert or update on public.invoices for each row execute function public.log_activity();
create trigger activity_defects after insert on public.defects for each row execute function public.log_activity();
create trigger activity_safety after insert on public.safety_observations for each row execute function public.log_activity();
create trigger activity_milestones after update on public.milestones for each row execute function public.log_activity();
create trigger activity_documents after insert on public.documents for each row execute function public.log_activity();
create trigger activity_visits after insert on public.inspection_visits for each row execute function public.log_activity();
