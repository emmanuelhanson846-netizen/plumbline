-- Plumbline: sign up and sign in with Google.
--
-- 1. New accounts take their name and photo from Google when there is one.
-- 2. A signed-in person can apply as an inspector, lawyer or architect afterwards
--    (Google sign-ups can't send registration details, so they finish on our site).
--    The application is always 'pending' and never changes anyone's role.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_as text := meta ->> 'signup_as';
  v_name text := left(coalesce(
    nullif(trim(meta ->> 'full_name'), ''),
    nullif(trim(meta ->> 'name'), ''),            -- Google
    split_part(new.email, '@', 1)), 120);
  v_phone text := left(nullif(trim(meta ->> 'phone'), ''), 40);
  v_avatar text := coalesce(meta ->> 'avatar_url', meta ->> 'picture');
  v_body text := upper(trim(coalesce(meta ->> 'registration_body', '')));
  v_years text := trim(coalesce(meta ->> 'years_experience', ''));
begin
  insert into public.profiles (id, full_name, email, phone, avatar_url)
  values (new.id, v_name, new.email, v_phone,
          case when v_avatar ~ '^https://' then left(v_avatar, 500) end);
  -- role is always 'customer'; only an admin can promote

  if v_as in ('inspector', 'lawyer', 'architect') then
    insert into public.partners (
      profile_id, full_name, partner_type, company, phone, email,
      registration_body, registration_number, city, years_experience, applied_online, status
    ) values (
      new.id, v_name, v_as::public.partner_type,
      left(nullif(trim(meta ->> 'company'), ''), 120),
      v_phone, new.email,
      case v_as
        when 'inspector' then case when v_body in ('COREN', 'CORBON') then v_body end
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

-- Apply as a professional from an existing account (used after Google sign-up).
create or replace function public.apply_as_partner(
  p_type text,
  p_registration_body text,
  p_registration_number text,
  p_phone text,
  p_company text default null,
  p_city text default null,
  p_years integer default null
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
  if p_type not in ('inspector', 'lawyer', 'architect') then raise exception 'Choose inspector, lawyer or architect'; end if;
  if exists (select 1 from public.partners where profile_id = me.id) then raise exception 'You have already applied'; end if;
  if length(trim(coalesce(p_registration_number, ''))) < 3 then raise exception 'Enter your registration number'; end if;
  if length(trim(coalesce(p_phone, ''))) < 7 then raise exception 'Enter a phone or WhatsApp number'; end if;
  if p_years is not null and (p_years < 0 or p_years > 70) then raise exception 'Enter your years of experience as a number'; end if;

  v_body := case p_type
    when 'inspector' then case when v_body in ('COREN', 'CORBON') then v_body end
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

revoke all on function public.apply_as_partner(text, text, text, text, text, text, integer) from public, anon;
grant execute on function public.apply_as_partner(text, text, text, text, text, text, integer) to authenticated;
