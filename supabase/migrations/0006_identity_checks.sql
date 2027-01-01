-- Plumbline: identity verification (KYC) at sign-up, using Dojah.
--
-- Every account except staff confirms who they are before using the portal:
--   * virtual NIN + live selfie, matched against the NIMC record, or
--   * a photo ID (passport, driver's licence, voter's card, NIN slip) + live selfie.
-- The server records the outcome with the service-role key. People can read their own
-- results but never write them, and only staff can settle a check that needs review.
-- We never store the vNIN (NIMC forbids it), the selfie or the ID photo.

create type public.identity_status as enum ('unverified', 'review', 'verified', 'failed');

alter table public.profiles
  add column if not exists identity_status public.identity_status not null default 'unverified',
  add column if not exists identity_verified_at timestamptz;

-- Staff accounts are trusted already.
update public.profiles set identity_status = 'verified', identity_verified_at = now()
 where role in ('ops', 'admin') and identity_status <> 'verified';

create table public.identity_checks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  method text not null check (method in ('vnin', 'photo_id')),
  provider text not null default 'dojah',
  outcome public.identity_status not null check (outcome in ('verified', 'review', 'failed')),
  face_confidence numeric(5, 2),
  liveness_passed boolean,
  liveness_probability numeric(5, 2),
  name_on_record text,
  name_matches boolean,
  id_type text,
  reason text,
  consent_at timestamptz not null,
  test_mode boolean not null default false,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create index identity_checks_profile on public.identity_checks (profile_id, created_at desc);
create index identity_checks_review on public.identity_checks (outcome) where outcome = 'review' and reviewed_at is null;

alter table public.identity_checks enable row level security;
create policy identity_checks_read on public.identity_checks
  for select to authenticated using (profile_id = auth.uid() or public.is_staff());
-- No insert/update/delete policies: only the server (service role) and the review function write here.

-- Role changes stay admin-only; identity status can only be set by the server or staff.
create or replace function public.protect_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null for the SQL editor / service role, which may set anything.
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only an admin can change roles';
  end if;
  if (new.identity_status is distinct from old.identity_status
      or new.identity_verified_at is distinct from old.identity_verified_at)
     and auth.uid() is not null and not public.is_staff() then
    raise exception 'Identity status is set by the ID check';
  end if;
  return new;
end $$;

-- A staff member settles a check that needed review (name differed, low match, photo ID).
create or replace function public.review_identity_check(p_check_id uuid, p_decision text, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  c public.identity_checks;
begin
  if not public.is_staff() then raise exception 'Only operations can review ID checks'; end if;
  if p_decision not in ('verified', 'failed') then raise exception 'Choose verified or failed'; end if;
  select * into c from public.identity_checks where id = p_check_id for update;
  if c.id is null then raise exception 'Check not found'; end if;
  if c.reviewed_at is not null then raise exception 'This check has already been reviewed'; end if;

  update public.identity_checks
     set reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(nullif(trim(p_note), ''), 500)
   where id = c.id;
  update public.profiles
     set identity_status = p_decision::public.identity_status,
         identity_verified_at = case when p_decision = 'verified' then now() end
   where id = c.profile_id;
end $$;

revoke all on function public.review_identity_check(uuid, text, text) from public, anon;
grant execute on function public.review_identity_check(uuid, text, text) to authenticated;
