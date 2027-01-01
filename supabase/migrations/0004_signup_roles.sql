-- Plumbline: sign up as a client, inspector, lawyer or architect.
--
-- Everyone who signs up gets the 'customer' role, exactly as before. A professional
-- (inspector, lawyer, architect) also gets a pending row in public.partners, which staff
-- verify on /app/admin/partners. Nothing a visitor sends at sign-up can grant access:
-- the role is fixed here, the partner status is always 'pending', and the registration
-- body is chosen by role, not taken on trust.

alter table public.partners
  add column if not exists city text,
  add column if not exists years_experience integer check (years_experience between 0 and 70),
  add column if not exists applied_online boolean not null default false;

-- One application per account.
create unique index if not exists partners_one_per_profile on public.partners (profile_id) where profile_id is not null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_as text := meta ->> 'signup_as';
  v_name text := left(coalesce(nullif(trim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1)), 120);
  v_phone text := left(nullif(trim(meta ->> 'phone'), ''), 40);
  v_body text := upper(trim(coalesce(meta ->> 'registration_body', '')));
  v_years text := trim(coalesce(meta ->> 'years_experience', ''));
begin
  insert into public.profiles (id, full_name, email, phone)
  values (new.id, v_name, new.email, v_phone);
  -- role is always 'customer'; only an admin can promote

  if v_as in ('inspector', 'lawyer', 'architect') then
    insert into public.partners (
      profile_id, full_name, partner_type, company, phone, email,
      registration_body, registration_number, city, years_experience, applied_online, status
    ) values (
      new.id,
      v_name,
      v_as::public.partner_type,
      left(nullif(trim(meta ->> 'company'), ''), 120),
      v_phone,
      new.email,
      case v_as
        when 'inspector' then case when v_body in ('COREN', 'CORBON') then v_body end
        when 'lawyer' then 'NBA'
        when 'architect' then 'ARCON'
      end,
      left(nullif(trim(meta ->> 'registration_number'), ''), 60),
      left(nullif(trim(meta ->> 'city'), ''), 80),
      case when v_years ~ '^[0-9]{1,2}$' then v_years::integer end,
      true,
      'pending'
    );
  end if;
  return new;
end $$;

-- Applicants can read (never change) their own application, to see its status.
drop policy if exists partners_self_read on public.partners;
create policy partners_self_read on public.partners
  for select to authenticated using (profile_id = auth.uid());
