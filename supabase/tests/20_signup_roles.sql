\set QUIET 1
\pset tuples_only on
\pset footer off
-- Sign-up as client / inspector / lawyer / architect (migration 0004).

\echo S1 client sign-up: customer profile, no application
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','client@x.ng','{"full_name":"Client One","phone":"+44 7700"}');
select 'role=' || role || ' applications=' || (select count(*) from partners where profile_id = p.id)
  from profiles p where id = '00000000-0000-0000-0000-0000000000a1';

\echo S2 inspector sign-up: still customer, pending application with COREN
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a2','insp.apply@x.ng',
  '{"full_name":"Ini Etim","phone":"+234 803","signup_as":"inspector","registration_body":"coren","registration_number":"R.12345","company":"Etim Builders","city":"Uyo","years_experience":"9"}');
select 'role=' || p.role || ' type=' || pa.partner_type || ' status=' || pa.status || ' body=' || pa.registration_body
       || ' no=' || pa.registration_number || ' yrs=' || pa.years_experience || ' online=' || pa.applied_online
  from profiles p join partners pa on pa.profile_id = p.id where p.id = '00000000-0000-0000-0000-0000000000a2';

\echo S3 lawyer and architect: body fixed by role whatever was sent
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a3','law@x.ng','{"full_name":"Law Yer","signup_as":"lawyer","registration_body":"COREN","registration_number":"SCN/1"}'),
 ('00000000-0000-0000-0000-0000000000a4','arc@x.ng','{"full_name":"Arch Itect","signup_as":"architect","registration_number":"A-77"}');
select partner_type || ' body=' || registration_body from partners
 where profile_id in ('00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000a4') order by partner_type;

\echo S4 tampering: signup_as admin, fake status, bad body, junk years -> customer, nothing granted
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a5','sneak@x.ng','{"full_name":"Sneak","signup_as":"admin","role":"admin","status":"verified"}'),
 ('00000000-0000-0000-0000-0000000000a6','sneak2@x.ng','{"full_name":"Sneak Two","signup_as":"inspector","registration_body":"MADEUP","years_experience":"lots","status":"verified"}');
select 'a5 role=' || role || ' applications=' || (select count(*) from partners where profile_id = p.id) from profiles p where id = '00000000-0000-0000-0000-0000000000a5';
select 'a6 role=' || p.role || ' status=' || pa.status || ' body=' || coalesce(pa.registration_body, 'null') || ' yrs=' || coalesce(pa.years_experience::text, 'null')
  from profiles p join partners pa on pa.profile_id = p.id where p.id = '00000000-0000-0000-0000-0000000000a6';

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;

\echo S5 applicant reads own application only (expect 1 then 0 rows for others)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select 'own rows=' || count(*) from partners where profile_id = '00000000-0000-0000-0000-0000000000a2';
select 'all rows visible=' || count(*) from partners;
\echo S6 applicant tries to verify themself (expect 0 rows updated)
update partners set status = 'verified' where profile_id = '00000000-0000-0000-0000-0000000000a2';
select 'status still ' || status from partners where profile_id = '00000000-0000-0000-0000-0000000000a2';
\echo S7 applicant tries to make themself inspector (expect ERROR Only an admin)
\set ON_ERROR_STOP 0
update profiles set role = 'inspector' where id = '00000000-0000-0000-0000-0000000000a2';
reset role;
\echo S8 second application for the same account is refused (expect ERROR duplicate key)
insert into partners (profile_id, full_name, partner_type) values ('00000000-0000-0000-0000-0000000000a2', 'Dup', 'lawyer');
