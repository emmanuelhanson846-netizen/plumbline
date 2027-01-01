\set QUIET 1
\pset tuples_only on
\pset footer off
-- Google sign-up and applying afterwards (migration 0005). Run after 20_signup_roles.sql.

\echo G1 Google sign-up: name and photo come from Google, role customer
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000b1','ada@gmail.com','{"name":"Ada Okon","picture":"https://lh3.googleusercontent.com/a/x","email_verified":true}'),
 ('00000000-0000-0000-0000-0000000000b2','bad@gmail.com','{"name":"Bad Pic","picture":"javascript:alert(1)"}');
select id::text ~ 'b1$' as b1, full_name, role, coalesce(avatar_url, 'no photo') from profiles
 where id in ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000b2') order by id;

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;

\set ON_ERROR_STOP 0
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
\echo G2 invalid applications (expect ERROR each: body, number, phone, type)
select public.apply_as_partner('inspector', 'MADEUP', 'R.1', '+234 803 000');
select public.apply_as_partner('inspector', 'COREN', 'x', '+234 803 000');
select public.apply_as_partner('inspector', 'COREN', 'R.123', '12');
select public.apply_as_partner('admin', 'COREN', 'R.123', '+234 803 000');
\echo G3 valid inspector application: pending, role unchanged, phone filled
select 'applied ' || (public.apply_as_partner('inspector', 'corbon', 'B.555', '+234 803 444 5555', null, 'Uyo', 6) is not null);
select 'status=' || status || ' body=' || registration_body || ' yrs=' || years_experience from partners where profile_id = auth.uid();
select 'role=' || role || ' phone=' || phone from profiles where id = auth.uid();
\echo G4 applying twice (expect ERROR already applied)
select public.apply_as_partner('lawyer', 'NBA', 'SCN/9', '+234 803 444 5555');
reset role;
\echo G5 lawyer body is fixed whatever is sent
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select 'applied ' || (public.apply_as_partner('lawyer', 'COREN', 'SCN/42', '+234 803 777 0000') is not null);
select 'body=' || registration_body from partners where profile_id = auth.uid();
reset role;
\echo G6 staff and inspectors cannot apply (expect ERROR)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.apply_as_partner('architect', 'ARCON', 'A-1', '+234 803 000 1111');
reset role;
\echo G7 signed-out caller cannot run it (expect ERROR permission denied)
set role anon;
select public.apply_as_partner('architect', 'ARCON', 'A-1', '+234 803 000 1111');
reset role;
