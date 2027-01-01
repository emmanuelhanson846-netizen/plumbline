-- Plumbline: client portal upgrade.
--   * engineers can sign up as professionals (COREN)
--   * professional listings (prices, working days, availability) and a directory
--   * clients request a professional; staff confirm (inspectors/engineers only after an
--     independence check) and the professional joins the project team
--   * chat threads with attachments, architect drawings with client decisions,
--     legal matters, Paystack payments for Plumbline's own invoices
--   * live photos: clients see in-app photos as they arrive, marked "not yet reviewed"
-- Nothing here lets a client move building money: payments only settle Plumbline invoices.

-- ============================================================ 1. engineers can sign up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_as text := meta ->> 'signup_as';
  v_name text := left(coalesce(
    nullif(trim(meta ->> 'full_name'), ''),
    nullif(trim(meta ->> 'name'), ''),
    split_part(new.email, '@', 1)), 120);
  v_phone text := left(nullif(trim(meta ->> 'phone'), ''), 40);
  v_avatar text := coalesce(meta ->> 'avatar_url', meta ->> 'picture');
  v_body text := upper(trim(coalesce(meta ->> 'registration_body', '')));
  v_years text := trim(coalesce(meta ->> 'years_experience', ''));
begin
  insert into public.profiles (id, full_name, email, phone, avatar_url)
  values (new.id, v_name, new.email, v_phone,
          case when v_avatar ~ '^https://' then left(v_avatar, 500) end);

  if v_as in ('inspector', 'lawyer', 'architect', 'engineer') then
    insert into public.partners (
      profile_id, full_name, partner_type, company, phone, email,
      registration_body, registration_number, city, years_experience, applied_online, status
    ) values (
      new.id, v_name, v_as::public.partner_type,
      left(nullif(trim(meta ->> 'company'), ''), 120),
      v_phone, new.email,
      case v_as
        when 'inspector' then case when v_body in ('COREN', 'CORBON') then v_body end
        when 'engineer' then 'COREN'
        when 'lawyer' then 'NBA'
        when 'architect' then 'ARCON'
      end,
      left(nullif(trim(meta ->> 'registration_number'), ''), 60),
      left(nullif(trim(meta ->> 'city'), ''), 80),
      case when v_years ~ '^[0-9]{1,2}$' then v_years::integer end,
      true, 'pending'
    );
  end if;
  return new;
end $$;

create or replace function public.apply_as_partner(
  p_type text, p_registration_body text, p_registration_number text, p_phone text,
  p_company text default null, p_city text default null, p_years integer default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  v_body text := upper(trim(coalesce(p_registration_body, '')));
  v_id uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if me.role <> 'customer' then raise exception 'Staff and inspector accounts can''t apply'; end if;
  if p_type not in ('inspector', 'lawyer', 'architect', 'engineer') then raise exception 'Choose inspector, engineer, lawyer or architect'; end if;
  if exists (select 1 from public.partners where profile_id = me.id) then raise exception 'You have already applied'; end if;
  if length(trim(coalesce(p_registration_number, ''))) < 3 then raise exception 'Enter your registration number'; end if;
  if length(trim(coalesce(p_phone, ''))) < 7 then raise exception 'Enter a phone or WhatsApp number'; end if;
  if p_years is not null and (p_years < 0 or p_years > 70) then raise exception 'Enter your years of experience as a number'; end if;
  v_body := case p_type
    when 'inspector' then case when v_body in ('COREN', 'CORBON') then v_body end
    when 'engineer' then 'COREN'
    when 'lawyer' then 'NBA'
    when 'architect' then 'ARCON'
  end;
  if v_body is null then raise exception 'Choose your registration body'; end if;
  update public.profiles set phone = left(trim(p_phone), 40) where id = me.id and phone is null;
  insert into public.partners (
    profile_id, full_name, partner_type, company, phone, email,
    registration_body, registration_number, city, years_experience, applied_online, status
  ) values (
    me.id, coalesce(me.full_name, me.email), p_type::public.partner_type,
    left(nullif(trim(p_company), ''), 120), left(trim(p_phone), 40), me.email,
    v_body, left(trim(p_registration_number), 60), left(nullif(trim(p_city), ''), 80),
    p_years, true, 'pending'
  ) returning id into v_id;
  return v_id;
end $$;

-- ============================================================ 2. listings and directory
create table public.professional_listings (
  partner_id uuid primary key references public.partners (id) on delete cascade,
  headline text check (char_length(headline) <= 160),
  bio text check (char_length(bio) <= 1200),
  city text check (char_length(city) <= 80),
  rate_ngn bigint check (rate_ngn between 0 and 100000000),
  rate_unit text not null default 'per_visit'
    check (rate_unit in ('per_visit', 'per_hour', 'per_day', 'per_review', 'per_case', 'per_drawing_set')),
  services text[] not null default '{}' check (coalesce(array_length(services, 1), 0) <= 8),
  work_days smallint[] not null default '{1,2,3,4,5}',
  next_available date,
  accepting_work boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.professional_listings enable row level security;

create or replace function public.my_partner_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.partners where profile_id = auth.uid() limit 1
$$;

create policy listings_select on public.professional_listings
  for select to authenticated using (public.is_staff() or partner_id = public.my_partner_id());
create policy listings_insert on public.professional_listings
  for insert to authenticated with check (partner_id = public.my_partner_id());
create policy listings_update on public.professional_listings
  for update to authenticated using (partner_id = public.my_partner_id() or public.is_staff())
  with check (partner_id = public.my_partner_id() or public.is_staff());
create policy listings_staff_delete on public.professional_listings
  for delete to authenticated using (public.is_staff());

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger listings_touch before update on public.professional_listings
  for each row execute function public.touch_updated_at();

-- What every signed-in person may see: verified professionals with a price set.
-- No phone, email or registration number; those stay private until a request is confirmed.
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
  where auth.uid() is not null
    and p.status = 'verified'
    and p.partner_type in ('inspector', 'engineer', 'lawyer', 'architect')
    and l.rate_ngn is not null
    and (p_type is null or p.partner_type::text = p_type)
  order by l.accepting_work desc, l.next_available nulls last, p.full_name
$$;

-- ============================================================ 3. project team
create table public.project_team (
  project_id uuid not null references public.projects (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  partner_id uuid references public.partners (id) on delete set null,
  role public.partner_type not null,
  added_by uuid references public.profiles (id),
  added_at timestamptz not null default now(),
  primary key (project_id, profile_id)
);
alter table public.project_team enable row level security;

create or replace function public.is_project_member(p_project_id uuid, p_roles text[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.project_team
    where project_id = p_project_id and profile_id = auth.uid()
      and (p_roles is null or role::text = any (p_roles))
  )
$$;

create policy team_select on public.project_team
  for select to authenticated
  using (public.is_staff() or public.is_project_customer(project_id) or profile_id = auth.uid());
create policy team_staff_delete on public.project_team
  for delete to authenticated using (public.is_staff());

-- A professional's own projects, with only what they need to know.
create or replace function public.my_team_projects()
returns table (project_id uuid, code text, title text, address text, city text, status text, role text, customer_name text, added_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.code, p.title, p.address, p.city, p.status::text, t.role::text, c.full_name, t.added_at
  from public.project_team t
  join public.projects p on p.id = t.project_id
  join public.profiles c on c.id = p.customer_id
  where t.profile_id = auth.uid()
  order by t.added_at desc
$$;

-- Team members and the client can see each other's names and contact details.
create or replace function public.can_see_profile(p_profile_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_profile_id = auth.uid()
      or public.is_staff()
      or exists (select 1 from public.profiles where id = p_profile_id and role in ('ops', 'admin'))
      or exists (
        select 1 from public.projects p
        where p.customer_id = auth.uid()
          and (
            p.project_manager_id = p_profile_id
            or exists (select 1 from public.inspection_visits v where v.project_id = p.id and v.inspector_id = p_profile_id)
            or exists (select 1 from public.project_team t where t.project_id = p.id and t.profile_id = p_profile_id)
          )
      )
      or exists (
        select 1 from public.projects p
        join public.inspection_visits v on v.project_id = p.id
        where v.inspector_id = auth.uid() and p.customer_id = p_profile_id
      )
      or exists (
        select 1 from public.project_team t
        join public.projects p on p.id = t.project_id
        where t.profile_id = auth.uid() and (p.customer_id = p_profile_id or p.project_manager_id = p_profile_id)
      )
$$;

-- ============================================================ 4. chat
create type public.thread_kind as enum ('team', 'direct', 'legal');

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind public.thread_kind not null,
  title text not null check (char_length(title) <= 120),
  partner_profile_id uuid references public.profiles (id) on delete set null,
  legal_matter_id uuid,
  last_message_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index threads_one_team on public.threads (project_id) where kind = 'team';
create unique index threads_one_direct on public.threads (project_id, partner_profile_id) where kind = 'direct';

create table public.thread_members (
  thread_id uuid not null references public.threads (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz,
  primary key (thread_id, profile_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id),
  body text not null default '' check (char_length(body) <= 4000),
  attachment_path text unique,
  attachment_name text check (char_length(attachment_name) <= 160),
  attachment_mime text,
  attachment_size bigint,
  attachment_sha256 text,
  created_at timestamptz not null default now(),
  check (char_length(trim(body)) > 0 or attachment_path is not null)
);
create index messages_thread on public.messages (thread_id, created_at);

alter table public.threads enable row level security;
alter table public.thread_members enable row level security;
alter table public.messages enable row level security;

create or replace function public.is_thread_member(p_thread_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff()
      or exists (select 1 from public.thread_members where thread_id = p_thread_id and profile_id = auth.uid())
$$;

create policy threads_select on public.threads for select to authenticated using (public.is_thread_member(id));
create policy thread_members_select on public.thread_members for select to authenticated using (public.is_thread_member(thread_id));
create policy messages_select on public.messages for select to authenticated using (public.is_thread_member(thread_id));
-- Text messages only; files are attached by the server after it fingerprints them.
create policy messages_insert on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and attachment_path is null and public.is_thread_member(thread_id));
-- Messages can't be edited or deleted: they're part of the project record.

create or replace function public.bump_thread() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.threads set last_message_at = new.created_at where id = new.thread_id;
  update public.thread_members set last_read_at = new.created_at where thread_id = new.thread_id and profile_id = new.sender_id;
  return new;
end $$;
create trigger messages_bump after insert on public.messages for each row execute function public.bump_thread();

-- Internal: create a thread with the given members (once).
create or replace function public._open_thread(p_project_id uuid, p_kind public.thread_kind, p_title text,
                                               p_partner uuid, p_matter uuid, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_kind = 'team' then
    select id into v_id from public.threads where project_id = p_project_id and kind = 'team';
  elsif p_kind = 'direct' then
    select id into v_id from public.threads where project_id = p_project_id and kind = 'direct' and partner_profile_id = p_partner;
  else
    select id into v_id from public.threads where legal_matter_id = p_matter;
  end if;
  if v_id is null then
    insert into public.threads (project_id, kind, title, partner_profile_id, legal_matter_id)
    values (p_project_id, p_kind, left(p_title, 120), p_partner, p_matter) returning id into v_id;
  end if;
  insert into public.thread_members (thread_id, profile_id)
  select v_id, m from unnest(p_members) as m where m is not null
  on conflict do nothing;
  return v_id;
end $$;
revoke all on function public._open_thread(uuid, public.thread_kind, text, uuid, uuid, uuid[]) from public, anon, authenticated;

-- The project's main conversation: client, project manager and Plumbline staff.
create or replace function public.ensure_team_thread(p_project_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare p public.projects;
begin
  select * into p from public.projects where id = p_project_id;
  if p.id is null or not (public.is_staff() or p.customer_id = auth.uid()) then raise exception 'Project not found'; end if;
  return public._open_thread(p.id, 'team', 'Project team', null, null, array[p.customer_id, p.project_manager_id]);
end $$;

create or replace function public.mark_thread_read(p_thread_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.thread_members set last_read_at = now() where thread_id = p_thread_id and profile_id = auth.uid()
$$;

-- ============================================================ 5. requests
create type public.request_status as enum ('requested', 'confirmed', 'declined', 'cancelled');

create table public.professional_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  customer_id uuid not null default auth.uid() references public.profiles (id),
  partner_id uuid not null references public.partners (id),
  partner_name text,
  partner_type text,
  service text not null check (char_length(service) between 2 and 120),
  preferred_date date,
  message text check (char_length(message) <= 1000),
  quoted_ngn bigint,
  rate_unit text,
  status public.request_status not null default 'requested',
  independence_confirmed boolean not null default false,
  staff_note text check (char_length(staff_note) <= 500),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index requests_open on public.professional_requests (status) where status = 'requested';
alter table public.professional_requests enable row level security;

create policy requests_select on public.professional_requests
  for select to authenticated
  using (public.is_staff() or customer_id = auth.uid()
         or exists (select 1 from public.partners p where p.id = partner_id and p.profile_id = auth.uid()));
create policy requests_insert on public.professional_requests
  for insert to authenticated
  with check (customer_id = auth.uid() and public.is_project_customer(project_id));

-- Whatever the browser sends, a new request starts clean and is priced from the listing.
create or replace function public.prepare_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.professional_listings; pt public.partners;
begin
  if auth.uid() is not null and not public.is_project_customer(new.project_id) then
    raise exception 'You can only request professionals for your own project';
  end if;
  select * into pt from public.partners where id = new.partner_id;
  select * into l from public.professional_listings where partner_id = new.partner_id;
  if pt.status is distinct from 'verified' or l.partner_id is null then raise exception 'This professional isn''t available'; end if;
  if new.preferred_date is not null and new.preferred_date < current_date then raise exception 'Choose a date from today'; end if;
  if exists (select 1 from public.professional_requests
             where project_id = new.project_id and partner_id = new.partner_id and status = 'requested') then
    raise exception 'You already have an open request with this professional';
  end if;
  new.customer_id := coalesce(auth.uid(), new.customer_id);
  new.status := 'requested';
  new.partner_name := pt.full_name;
  new.partner_type := pt.partner_type::text;
  new.quoted_ngn := l.rate_ngn;
  new.rate_unit := l.rate_unit;
  new.independence_confirmed := false;
  new.staff_note := null; new.decided_by := null; new.decided_at := null;
  new.created_at := now();
  return new;
end $$;
create trigger requests_prepare before insert on public.professional_requests
  for each row execute function public.prepare_request();

create or replace function public.cancel_professional_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.professional_requests set status = 'cancelled'
   where id = p_id and customer_id = auth.uid() and status = 'requested';
  if not found then raise exception 'Request not found or already decided'; end if;
end $$;

-- ============================================================ 6. legal matters
create type public.legal_status as enum ('open', 'in_progress', 'opinion_issued', 'closed');

create table public.legal_matters (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  lawyer_profile_id uuid not null references public.profiles (id),
  request_id uuid references public.professional_requests (id) on delete set null,
  title text not null check (char_length(title) <= 160),
  summary text check (char_length(summary) <= 2000),
  status public.legal_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.legal_events (
  id bigint generated always as identity primary key,
  matter_id uuid not null references public.legal_matters (id) on delete cascade,
  status public.legal_status not null,
  note text check (char_length(note) <= 1000),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
alter table public.legal_matters enable row level security;
alter table public.legal_events enable row level security;
alter table public.threads add constraint threads_matter_fk foreign key (legal_matter_id) references public.legal_matters (id) on delete cascade;

create policy legal_select on public.legal_matters
  for select to authenticated
  using (public.is_staff() or public.is_project_customer(project_id) or lawyer_profile_id = auth.uid());
create policy legal_events_select on public.legal_events
  for select to authenticated
  using (exists (select 1 from public.legal_matters m where m.id = matter_id
                 and (public.is_staff() or public.is_project_customer(m.project_id) or m.lawyer_profile_id = auth.uid())));

create or replace function public.update_legal_matter(p_id uuid, p_status text, p_note text default null, p_summary text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m public.legal_matters;
begin
  select * into m from public.legal_matters where id = p_id for update;
  if m.id is null or not (public.is_staff() or m.lawyer_profile_id = auth.uid()) then raise exception 'Only the lawyer on this matter can update it'; end if;
  if p_status not in ('open', 'in_progress', 'opinion_issued', 'closed') then raise exception 'Choose a valid status'; end if;
  update public.legal_matters
     set status = p_status::public.legal_status, summary = coalesce(nullif(trim(p_summary), ''), summary), updated_at = now()
   where id = p_id;
  insert into public.legal_events (matter_id, status, note, created_by)
  values (p_id, p_status::public.legal_status, left(nullif(trim(p_note), ''), 1000), auth.uid());
end $$;

-- ============================================================ 7. staff decide a request
create or replace function public.decide_professional_request(
  p_id uuid, p_decision text, p_independence boolean default false, p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare r public.professional_requests; pt public.partners; pr public.projects; v_matter uuid;
begin
  if not public.is_staff() then raise exception 'Only operations can confirm requests'; end if;
  if p_decision not in ('confirmed', 'declined') then raise exception 'Choose confirm or decline'; end if;
  select * into r from public.professional_requests where id = p_id for update;
  if r.id is null then raise exception 'Request not found'; end if;
  if r.status <> 'requested' then raise exception 'This request has already been decided'; end if;
  select * into pt from public.partners where id = r.partner_id;
  select * into pr from public.projects where id = r.project_id;

  if p_decision = 'confirmed' then
    if pt.status <> 'verified' or pt.profile_id is null then raise exception 'This professional is no longer verified'; end if;
    if pt.partner_type in ('inspector', 'engineer') and not coalesce(p_independence, false) then
      raise exception 'Confirm the independence declaration before adding an inspector or engineer';
    end if;
    insert into public.project_team (project_id, profile_id, partner_id, role, added_by)
    values (r.project_id, pt.profile_id, pt.id, pt.partner_type, auth.uid())
    on conflict (project_id, profile_id) do nothing;
    perform public._open_thread(r.project_id, 'direct', pt.full_name, pt.profile_id, null, array[pr.customer_id, pt.profile_id]);
    if pt.partner_type = 'lawyer' then
      insert into public.legal_matters (project_id, lawyer_profile_id, request_id, title, summary)
      values (r.project_id, pt.profile_id, r.id, r.service, r.message) returning id into v_matter;
      insert into public.legal_events (matter_id, status, note, created_by) values (v_matter, 'open', 'Request confirmed by Plumbline', auth.uid());
      perform public._open_thread(r.project_id, 'legal', r.service, pt.profile_id, v_matter, array[pr.customer_id, pt.profile_id]);
    end if;
    insert into public.activity (project_id, actor_id, kind, message)
    values (r.project_id, auth.uid(), 'team', pt.full_name || ' joined the project as ' || replace(pt.partner_type::text, '_', ' '));
  end if;

  update public.professional_requests
     set status = p_decision::public.request_status,
         independence_confirmed = (p_decision = 'confirmed' and coalesce(p_independence, false)),
         staff_note = left(nullif(trim(p_note), ''), 500), decided_by = auth.uid(), decided_at = now()
   where id = r.id;
end $$;

-- ============================================================ 8. drawings
create type public.drawing_status as enum ('shared', 'approved', 'changes_requested', 'superseded');

create table public.drawings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  discipline text not null default 'architectural'
    check (discipline in ('architectural', 'structural', 'mechanical', 'electrical', 'other')),
  revision integer not null default 1,
  notes text check (char_length(notes) <= 1000),
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  sha256 text not null,
  uploaded_by uuid not null references public.profiles (id),
  status public.drawing_status not null default 'shared',
  client_note text check (char_length(client_note) <= 1000),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index drawings_project on public.drawings (project_id, lower(title), revision desc);
alter table public.drawings enable row level security;

create policy drawings_select on public.drawings
  for select to authenticated
  using (public.is_staff() or public.is_project_customer(project_id)
         or public.is_project_member(project_id, array['architect', 'engineer'])
         or public.is_project_inspector(project_id));
-- No insert policy: the server records drawings after fingerprinting the file.

create or replace function public.number_drawing() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select coalesce(max(revision), 0) + 1 into new.revision
    from public.drawings where project_id = new.project_id and lower(title) = lower(new.title);
  new.status := 'shared'; new.client_note := null; new.decided_at := null; new.created_at := now();
  update public.drawings set status = 'superseded'
   where project_id = new.project_id and lower(title) = lower(new.title) and status in ('shared', 'changes_requested');
  return new;
end $$;
create trigger drawings_number before insert on public.drawings for each row execute function public.number_drawing();

create or replace function public.decide_drawing(p_id uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare x public.drawings;
begin
  select * into x from public.drawings where id = p_id for update;
  if x.id is null or not public.is_project_customer(x.project_id) then raise exception 'Only the owner can decide on drawings'; end if;
  if x.status <> 'shared' then raise exception 'This drawing has already been decided or replaced'; end if;
  if p_decision not in ('approved', 'changes_requested') then raise exception 'Choose approve or request changes'; end if;
  update public.drawings set status = p_decision::public.drawing_status, client_note = left(nullif(trim(p_note), ''), 1000), decided_at = now()
   where id = p_id;
  insert into public.activity (project_id, actor_id, kind, message)
  values (x.project_id, auth.uid(), 'drawing',
          x.title || ' revision ' || x.revision || case when p_decision = 'approved' then ' approved by the owner' else ': owner requested changes' end);
end $$;

-- ============================================================ 9. payments (Plumbline invoices only)
create type public.payment_status as enum ('pending', 'success', 'failed', 'abandoned');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete restrict,
  project_id uuid not null references public.projects (id) on delete cascade,
  payer_id uuid not null references public.profiles (id),
  provider text not null default 'paystack',
  reference text not null unique,
  amount_ngn bigint not null check (amount_ngn > 0),
  status public.payment_status not null default 'pending',
  channel text,
  paid_at timestamptz,
  test_mode boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index payments_one_success on public.payments (invoice_id) where status = 'success';
alter table public.payments enable row level security;
create policy payments_select on public.payments
  for select to authenticated using (public.is_staff() or payer_id = auth.uid() or public.is_project_customer(project_id));
-- No insert/update policies: only the server creates and settles payments, after Paystack confirms.

-- ============================================================ 10. live photos for clients
drop policy if exists media_select on public.media;
create policy media_select on public.media
  for select to authenticated
  using (
    public.is_staff()
    or uploaded_by = auth.uid()
    or exists (select 1 from public.inspection_visits v where v.id = visit_id and v.inspector_id = auth.uid())
    or (
      public.is_project_customer(project_id)
      and (
        source = 'supporting'
        or (report_id is not null and exists (
          select 1 from public.inspection_reports r where r.id = report_id and r.released_at is not null
        ))
        -- live: in-app photos from a visit that has started, shown as "not yet reviewed"
        or (source = 'in_app' and exists (
          select 1 from public.inspection_visits v
          where v.id = visit_id and v.status in ('in_progress', 'submitted', 'released')
        ))
      )
    )
  );

-- ============================================================ 11. storage and realtime
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('drawings', 'drawings', false, 52428800),     -- 50 MB: plans, PDFs, images
  ('attachments', 'attachments', false, 26214400) -- 25 MB: files shared in chat
on conflict (id) do nothing;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.media; exception when duplicate_object then null; end;
  end if;
end $$;

-- ============================================================ 12. grants
revoke all on function public.list_professionals(text) from public, anon;
revoke all on function public.my_team_projects() from public, anon;
revoke all on function public.ensure_team_thread(uuid) from public, anon;
revoke all on function public.mark_thread_read(uuid) from public, anon;
revoke all on function public.cancel_professional_request(uuid) from public, anon;
revoke all on function public.decide_professional_request(uuid, text, boolean, text) from public, anon;
revoke all on function public.update_legal_matter(uuid, text, text, text) from public, anon;
revoke all on function public.decide_drawing(uuid, text, text) from public, anon;
grant execute on function public.list_professionals(text), public.my_team_projects(), public.ensure_team_thread(uuid),
  public.mark_thread_read(uuid), public.cancel_professional_request(uuid),
  public.decide_professional_request(uuid, text, boolean, text), public.update_legal_matter(uuid, text, text, text),
  public.decide_drawing(uuid, text, text) to authenticated;
