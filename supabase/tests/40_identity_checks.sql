\set QUIET 1
\pset tuples_only on
\pset footer off
-- Identity verification (migration 0006). Run after 10, 20 and 30.

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;

\echo K1 new accounts start unverified (the app lets staff in by role)
select 'customer E: ' || identity_status from profiles where id = '00000000-0000-0000-0000-00000000000e';
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000c1','kyc@x.ng','{"full_name":"Kemi Bassey"}');
select 'new sign-up: ' || identity_status from profiles where id = '00000000-0000-0000-0000-0000000000c1';

\set ON_ERROR_STOP 0
\echo K2 user marks themself verified (expect ERROR Identity status is set by the ID check)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
update profiles set identity_status = 'verified' where id = auth.uid();
\echo K3 user can still edit their own phone
update profiles set phone = '+234 800' where id = auth.uid();
select 'phone=' || phone || ' status=' || identity_status from profiles where id = auth.uid();
\echo K4 user writes their own check record (expect ERROR row-level security)
insert into identity_checks (profile_id, method, outcome, consent_at) values (auth.uid(), 'vnin', 'verified', now());
reset role;

\echo K5 server (service role, no signed-in user) records a check needing review
select set_config('request.jwt.claim.sub', '', false);
insert into identity_checks (id, profile_id, method, outcome, face_confidence, name_on_record, name_matches, reason, consent_at)
values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c1','vnin','review',91.5,'KEMI ADA BASSEY-UDO',false,'Name differs from the NIN record',now());
update profiles set identity_status = 'review' where id = '00000000-0000-0000-0000-0000000000c1';
select 'status now ' || identity_status from profiles where id = '00000000-0000-0000-0000-0000000000c1';

\echo K6 user sees only their own checks (1), another customer sees 0
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); select 'own=' || count(*) from identity_checks;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f'); select 'other=' || count(*) from identity_checks;
\echo K7 customer tries to approve (expect ERROR Only operations)
select public.review_identity_check('50000000-0000-0000-0000-000000000001', 'verified');
\echo K8 ops approves; profile becomes verified; second review refused (expect ERROR already been reviewed)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.review_identity_check('50000000-0000-0000-0000-000000000001', 'verified', 'Married name; checked by phone');
select 'after review: ' || identity_status || ' at=' || (identity_verified_at is not null) from profiles where id = '00000000-0000-0000-0000-0000000000c1';
select public.review_identity_check('50000000-0000-0000-0000-000000000001', 'failed');
\echo K9 ops still cannot change roles (expect role still customer)
update profiles set role = 'inspector' where id = '00000000-0000-0000-0000-0000000000c1';
reset role;
select 'role=' || role from profiles where id = '00000000-0000-0000-0000-0000000000c1';
reset role;
\echo K10 signed-out caller cannot review (expect ERROR permission denied)
set role anon;
select public.review_identity_check('50000000-0000-0000-0000-000000000001', 'verified');
reset role;
