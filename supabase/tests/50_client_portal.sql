\set QUIET 1
\pset tuples_only on
\pset footer off
-- Client portal (migration 0007). Run after 10, 20, 30 and 40.
-- People: E = client who owns project P, F = another client, B = ops,
-- a2 = inspector, a3 = lawyer, a4 = architect (signed up in test 20), b1 = pending inspector (test 30).

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create or replace function pg_temp.as_server() returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', '', false); end $$;
\set P '''10000000-0000-0000-0000-000000000001'''
\set E '''00000000-0000-0000-0000-00000000000e'''
\set F '''00000000-0000-0000-0000-00000000000f'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set A2 '''00000000-0000-0000-0000-0000000000a2'''
\set A3 '''00000000-0000-0000-0000-0000000000a3'''
\set A4 '''00000000-0000-0000-0000-0000000000a4'''
\set B1 '''00000000-0000-0000-0000-0000000000b1'''

select pg_temp.as_server();
update partners set status = 'verified', verified_at = now() where profile_id in (:A2, :A3, :A4);
select id as a2pid from partners where profile_id = :A2 \gset
select id as a3pid from partners where profile_id = :A3 \gset
select id as b1pid from partners where profile_id = :B1 \gset

\echo E1 engineer sign-up gets COREN and stays pending
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000d1','eng@x.ng','{"full_name":"Uwem Akpan","signup_as":"engineer","registration_number":"R.999","registration_body":"CORBON"}');
select partner_type || ' ' || registration_body || ' ' || status from partners where profile_id = '00000000-0000-0000-0000-0000000000d1';

\set ON_ERROR_STOP 0
\echo L1 professionals write their own listing; not someone elses (expect ERROR row-level security)
set role authenticated;
select pg_temp.as_user(:A2);
insert into professional_listings (partner_id, headline, rate_ngn, rate_unit, work_days) values (my_partner_id(), 'Civil engineer', 85000, 'per_visit', '{1,2,3,4,5}');
insert into professional_listings (partner_id, rate_ngn) values (:'a3pid', 1);
select pg_temp.as_user(:A3);
insert into professional_listings (partner_id, headline, rate_ngn, rate_unit) values (my_partner_id(), 'Property lawyer', 250000, 'per_case');
select pg_temp.as_user(:A4);
insert into professional_listings (partner_id, headline, rate_ngn, rate_unit) values (my_partner_id(), 'Architect', 400000, 'per_drawing_set');
select pg_temp.as_user(:B1);
insert into professional_listings (partner_id, headline, rate_ngn) values (my_partner_id(), 'Pending inspector', 60000);
\echo L2 directory shows the three verified, priced professionals, not the pending one
select pg_temp.as_user(:E);
select full_name || ' · ' || partner_type || ' · ' || rate_ngn from list_professionals() order by full_name;
select 'lawyers only: ' || count(*) from list_professionals('lawyer');
\echo L3 a client cannot read listings directly (expect 0)
select 'direct listing rows: ' || count(*) from professional_listings;
reset role;
\echo L4 signed-out caller (expect ERROR permission denied)
set role anon; select * from list_professionals(); reset role;

\echo R1 client request is cleaned up: status forced to requested, price from the listing
set role authenticated; select pg_temp.as_user(:E);
insert into professional_requests (project_id, partner_id, service, preferred_date, status, quoted_ngn, independence_confirmed)
select :P, partner_id, 'Stage inspection', current_date + 3, 'confirmed', 1, true from list_professionals() where full_name = 'Ini Etim';
select status || ' quoted=' || quoted_ngn || ' ' || rate_unit || ' independence=' || independence_confirmed from professional_requests where customer_id = :E;
\echo R2 duplicate open request (expect ERROR already have an open request)
insert into professional_requests (project_id, partner_id, service) values (:P, :'a2pid', 'Again');
\echo R3 request for someone elses project (expect ERROR row-level security)
select pg_temp.as_user(:F);
insert into professional_requests (project_id, partner_id, service) values (:P, :'a2pid', 'Sneaky');
\echo R4 request for an unverified professional (expect ERROR isnt available)
select pg_temp.as_user(:E);
insert into professional_requests (project_id, partner_id, service) values (:P, :'b1pid', 'Pending one');
\echo R5 client cant approve their own request (expect 0 rows updated, then ERROR Only operations)
update professional_requests set status = 'confirmed' where customer_id = :E;
select status from professional_requests where customer_id = :E;
select decide_professional_request(id, 'confirmed', true) from professional_requests where customer_id = :E;
\echo R6 inspector the professional can see the request (1), another client cant (0)
select pg_temp.as_user(:A2); select 'inspector sees ' || count(*) from professional_requests;
select pg_temp.as_user(:F); select 'other client sees ' || count(*) from professional_requests;
\echo R7 ops confirms without independence (expect ERROR Confirm the independence), then with it
select pg_temp.as_user(:B);
select decide_professional_request(id, 'confirmed', false) from professional_requests where customer_id = :E and status = 'requested';
select decide_professional_request(id, 'confirmed', true, 'Declaration checked') from professional_requests where customer_id = :E and status = 'requested';
select 'team: ' || string_agg(role::text, ',') from project_team where project_id = :P;
select 'direct thread members: ' || count(*) from thread_members m join threads t on t.id = m.thread_id where t.project_id = :P and t.kind = 'direct';
\echo R8 deciding twice (expect ERROR already been decided)
select decide_professional_request(id, 'declined') from professional_requests where customer_id = :E;
\echo R9 lawyer request creates a legal matter and a legal thread
select pg_temp.as_user(:E);
insert into professional_requests (project_id, partner_id, service, message) values (:P, :'a3pid', 'Contract review', 'Please review the builder agreement');
select pg_temp.as_user(:B);
select decide_professional_request(id, 'confirmed') from professional_requests where partner_id = :'a3pid';
select 'legal matters: ' || count(*) || ', legal threads: ' || (select count(*) from threads where kind = 'legal' and project_id = :P) from legal_matters where project_id = :P;

\echo T1 team members see the client and each other; an outsider client sees no one
select pg_temp.as_user(:A2); select 'inspector sees client: ' || count(*) from profiles where id = :E;
select pg_temp.as_user(:E); select 'client sees team: ' || count(*) from profiles where id in (:A2, :A3);
select pg_temp.as_user(:F); select 'outsider sees team: ' || count(*) from profiles where id in (:A2, :A3);
select pg_temp.as_user(:A2); select 'my projects: ' || count(*) || ' as ' || string_agg(role, ',') from my_team_projects();

\echo C1 chat: client opens the team thread and posts
select pg_temp.as_user(:E);
select 'team thread ' || (ensure_team_thread(:P) is not null);
insert into messages (thread_id, body) select id, 'Hello team' from threads where project_id = :P and kind = 'team';
\echo C2 outsider cant open, read or post (expect ERROR, 0, ERROR)
select pg_temp.as_user(:F);
select ensure_team_thread(:P);
select 'outsider reads ' || count(*) from messages;
insert into messages (thread_id, body) select id, 'hi' from threads limit 1;
insert into messages (thread_id, body) values ((select id from threads where project_id = :P and kind = 'team'), 'hi');
\echo C3 client cant fake an attachment, edit or delete (expect ERROR, then 0 and 0 rows changed)
select pg_temp.as_user(:E);
insert into messages (thread_id, body, attachment_path) select id, 'file', 'x/y.pdf' from threads where project_id = :P and kind = 'team';
update messages set body = 'edited' where sender_id = :E;
delete from messages where sender_id = :E;
select 'messages still ' || count(*) || ', body ' || min(body) from messages where sender_id = :E;
\echo C4 inspector posts in their direct thread; cant read the team thread (0)
select pg_temp.as_user(:A2);
insert into messages (thread_id, body) select id, 'Hello from site' from threads where kind = 'direct' and partner_profile_id = :A2;
select 'inspector reads team thread: ' || count(*) from messages m join threads t on t.id = m.thread_id where t.kind = 'team';
select 'inspector reads direct thread: ' || count(*) from messages m join threads t on t.id = m.thread_id where t.kind = 'direct';
\echo C5 ops can read the project conversation
select pg_temp.as_user(:B); select 'ops reads ' || count(*) from messages;

\echo D1 server records two revisions; the first is superseded
reset role; select pg_temp.as_server();
insert into drawings (project_id, title, storage_path, sha256, uploaded_by) values (:P, 'Ground floor plan', 'p/1.pdf', 'aa', :A4), (:P, 'ground floor PLAN', 'p/2.pdf', 'bb', :A4);
select title || ' rev ' || revision || ' ' || status from drawings order by revision;
\echo D2 architect not on the team cant see drawings (0); client can (2)
set role authenticated;
select pg_temp.as_user(:A4); select 'architect sees ' || count(*) from drawings;
select pg_temp.as_user(:E); select 'client sees ' || count(*) from drawings;
\echo D3 client approves rev 2; deciding again or deciding a superseded one (expect ERROR, ERROR)
select decide_drawing(id, 'approved', 'Looks good') from drawings where revision = 2;
select decide_drawing(id, 'approved') from drawings where revision = 2;
select decide_drawing(id, 'approved') from drawings where revision = 1;
select 'rev 2 now ' || status from drawings where revision = 2;
\echo D4 another client cant decide (expect ERROR Only the owner)
select pg_temp.as_user(:F); select decide_drawing(id, 'approved') from drawings limit 1;
select decide_drawing((select id from drawings where revision = 1), 'approved');
\echo D5 a client cant upload a drawing record directly (expect ERROR row-level security)
select pg_temp.as_user(:E);
insert into drawings (project_id, title, storage_path, sha256, uploaded_by) values (:P, 'Fake', 'p/3.pdf', 'cc', :E);

\echo G1 lawyer updates the matter; client cant (expect ok, then ERROR)
select pg_temp.as_user(:A3);
select update_legal_matter(id, 'in_progress', 'Agreement reviewed, two clauses to change') from legal_matters;
select pg_temp.as_user(:E);
select update_legal_matter(id, 'closed') from legal_matters;
select 'matter ' || status || ', events ' || (select count(*) from legal_events) from legal_matters;

\echo P1 client cant create a payment (expect ERROR); server can; payer sees it, outsider doesnt
insert into payments (invoice_id, project_id, payer_id, reference, amount_ngn) values (gen_random_uuid(), :P, :E, 'x', 1);
reset role; select pg_temp.as_server();
insert into invoices (id, project_id, description, amount_ngn, status) values ('70000000-0000-0000-0000-000000000001', :P, 'Instalment', 1050000, 'sent');
insert into payments (invoice_id, project_id, payer_id, reference, amount_ngn, status) values ('70000000-0000-0000-0000-000000000001', :P, :E, 'PLB-TEST-1', 1050000, 'success');
\echo P2 a second successful payment for the same invoice (expect ERROR duplicate key)
insert into payments (invoice_id, project_id, payer_id, reference, amount_ngn, status) values ('70000000-0000-0000-0000-000000000001', :P, :E, 'PLB-TEST-2', 1050000, 'success');
set role authenticated;
select pg_temp.as_user(:E); select 'payer sees ' || count(*) from payments;
select pg_temp.as_user(:F); select 'outsider sees ' || count(*) from payments;

\echo M1 live photos: client sees in-app photos once the visit has started, never before
reset role; select pg_temp.as_server();
insert into inspection_visits (id, project_id, inspector_id, scheduled_for, status, conflict_declared) values
 ('80000000-0000-0000-0000-000000000001', :P, '00000000-0000-0000-0000-00000000000c', now(), 'scheduled', true);
insert into inspection_reports (id, visit_id, project_id) values ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001', :P);
insert into media (project_id, visit_id, report_id, storage_path, sha256, source, uploaded_by) values
 (:P, '80000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000001', 'live/1.jpg', 'dd', 'in_app', '00000000-0000-0000-0000-00000000000c');
set role authenticated; select pg_temp.as_user(:E);
select 'before visit starts: ' || count(*) from media where storage_path = 'live/1.jpg';
reset role; select pg_temp.as_server();
update inspection_visits set status = 'in_progress' where id = '80000000-0000-0000-0000-000000000001';
set role authenticated; select pg_temp.as_user(:E);
select 'during visit: ' || count(*) from media where storage_path = 'live/1.jpg';
select pg_temp.as_user(:F); select 'other client: ' || count(*) from media where storage_path = 'live/1.jpg';
reset role;
