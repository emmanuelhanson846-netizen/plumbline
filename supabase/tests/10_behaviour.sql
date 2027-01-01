\set QUIET 1
\pset tuples_only on
\pset footer off
-- ids: a admin, b ops, c inspector, d inspector2, e customer, f customer2
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','admin@x.ng','{"full_name":"Admin A"}'),
 ('00000000-0000-0000-0000-00000000000b','ops@x.ng','{"full_name":"Ops B"}'),
 ('00000000-0000-0000-0000-00000000000c','insp@x.ng','{"full_name":"Insp C"}'),
 ('00000000-0000-0000-0000-00000000000d','insp2@x.ng','{"full_name":"Insp D"}'),
 ('00000000-0000-0000-0000-00000000000e','cust@x.ng','{"full_name":"Cust E","phone":"+44"}'),
 ('00000000-0000-0000-0000-00000000000f','cust2@x.ng','{"full_name":"Cust F"}');
update profiles set role='admin' where id='00000000-0000-0000-0000-00000000000a';
update profiles set role='ops' where id='00000000-0000-0000-0000-00000000000b';
update profiles set role='inspector' where id in ('00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000d');
select 'profiles created: ' || count(*) from profiles;

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;

\set ON_ERROR_STOP 0
\echo
\echo T1 customer tries to make themself admin (expect ERROR Only an admin)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
update profiles set role='admin' where id='00000000-0000-0000-0000-00000000000e';
reset role;

\echo T2 ops creates project for customer E
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into projects (id, title, customer_id, latitude, longitude, budget_ngn) values ('10000000-0000-0000-0000-000000000001','House','00000000-0000-0000-0000-00000000000e',5.02,7.93,50000000);
insert into milestones (id, project_id, name, sort_order) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Foundation',1);
select 'project code ' || code from projects;
reset role;

\echo T3 customer E sees 1 project; customer F sees 0; inspector C sees 0 before assignment
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e'); select 'E sees ' || count(*) from projects;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f'); select 'F sees ' || count(*) from projects;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c'); select 'C sees ' || count(*) from projects;
\echo T3b customer tries to create a project (expect ERROR row-level security)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
insert into projects (title, customer_id) values ('Mine','00000000-0000-0000-0000-00000000000e');
reset role;

\echo T4 ops assigns visit to inspector C; C now sees project
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into inspection_visits (id, project_id, milestone_id, inspector_id, scheduled_for) values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c', now() + interval '1 day');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c'); select 'C sees ' || count(*) from projects;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d'); select 'D (not assigned) sees ' || count(*) from projects;
reset role;

\echo T5 inspector D (not assigned) tries to create report (expect ERROR)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into inspection_reports (visit_id, project_id) values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');
\echo T5b assigned inspector C creates draft report (expect OK)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into inspection_reports (id, visit_id, project_id, checklist) values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','[{"id":"a","label":"x","result":"pass","note":""}]');
select 'C sees draft: ' || count(*) from inspection_reports;
\echo T5c C tries to mark submitted directly (expect ERROR row-level security)
update inspection_reports set status='submitted' where id='40000000-0000-0000-0000-000000000001';
\echo T5d C inserts media directly (expect ERROR - only server may write evidence)
insert into media (project_id, storage_path, sha256, source, uploaded_by) values ('10000000-0000-0000-0000-000000000001','x/y.jpg','fake','in_app','00000000-0000-0000-0000-00000000000c');
\echo T5e C adds a defect to draft (expect OK)
insert into defects (report_id, project_id, title, severity) values ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Crack','major');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer sees draft reports: ' || count(*) || ', defects: ' || (select count(*) from defects) from inspection_reports;
reset role;

\echo T6 submit without declaration / without photo
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
update inspection_reports set rating='minor_issues', summary='ok' where id='40000000-0000-0000-0000-000000000001';
select submit_report('40000000-0000-0000-0000-000000000001');
select declare_conflict('30000000-0000-0000-0000-000000000001');
select submit_report('40000000-0000-0000-0000-000000000001');
reset role;
-- the server (service role) writes evidence after hashing
insert into media (id, project_id, visit_id, report_id, storage_path, sha256, source, uploaded_by, uploaded_at)
values ('50000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','p/v/1.jpg', repeat('ab',32),'in_app','00000000-0000-0000-0000-00000000000c', '2001-01-01');
select 'uploaded_at forced to server time: ' || (uploaded_at > now() - interval '1 minute') from media;
\echo T6b D tries to submit the report of C (expect ERROR only the assigned inspector)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select submit_report('40000000-0000-0000-0000-000000000001');
\echo T6c C submits (expect a 64-char hash)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select 'hash length ' || length(submit_report('40000000-0000-0000-0000-000000000001'));
reset role;

\echo T7 locked report: edits, defects, evidence and deletion all refused (expect 4 ERRORs)
update inspection_reports set summary='changed' where id='40000000-0000-0000-0000-000000000001';
insert into defects (report_id, project_id, title) values ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','late');
insert into media (project_id, report_id, storage_path, sha256, source, uploaded_by) values ('10000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','p/v/2.jpg','h','in_app','00000000-0000-0000-0000-00000000000c');
delete from inspection_reports where id='40000000-0000-0000-0000-000000000001';
\echo T7b evidence row cannot be edited (expect ERROR)
update media set sha256='tampered';

\echo T8 customer before release sees 0 reports; customer cannot release; ops releases
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer sees reports before release: ' || count(*) from inspection_reports;
select release_report('40000000-0000-0000-0000-000000000001');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select release_report('40000000-0000-0000-0000-000000000001');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer after release sees reports ' || (select count(*) from inspection_reports) || ', defects ' || (select count(*) from defects) || ', media ' || (select count(*) from media);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f'); select 'customer2 sees reports (expect 0): ' || count(*) from inspection_reports;
reset role;

\echo T9 addenda: customer refused, inspector allowed, no edits
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
insert into report_addenda (report_id, author_id, body) values ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000e','hi');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into report_addenda (report_id, author_id, body) values ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c','Follow-up note');
select 'addenda: ' || count(*) from report_addenda;
reset role;
update report_addenda set body='edited';

\echo T10 approvals: wrong customer refused, owner decides once
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into approvals (id, project_id, title, amount_ngn) values ('60000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Pay contractor',4200000);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
select decide_approval('60000000-0000-0000-0000-000000000001','approved','x');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
update approvals set status='approved' where id='60000000-0000-0000-0000-000000000001';
select 'direct update changed rows? status now: ' || status from approvals;
select decide_approval('60000000-0000-0000-0000-000000000001','approved','fine');
select 'status ' || status || ' by owner: ' || (decided_by = '00000000-0000-0000-0000-00000000000e') from approvals;
select decide_approval('60000000-0000-0000-0000-000000000001','rejected','changed mind');
reset role;

\echo T11 leads: public can submit but not read or fake status
set role anon; select pg_temp.as_user('');
insert into leads (full_name, phone) values ('Visitor', '+44 1');
select 'anon reads leads: ' || count(*) from leads;
insert into leads (full_name, status) values ('Faker', 'won');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer reads leads: ' || count(*) from leads;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select 'ops reads leads: ' || count(*) from leads;
reset role;

\echo T12 draft invoices hidden from customer; title docs hidden from inspector
insert into invoices (project_id, description, amount_ngn, status) values ('10000000-0000-0000-0000-000000000001','Draft fee',100,'draft'), ('10000000-0000-0000-0000-000000000001','Sent fee',200,'sent');
insert into documents (project_id, name, category, storage_path, sha256, uploaded_by) values
 ('10000000-0000-0000-0000-000000000001','Drawings.pdf','drawing','10000000-0000-0000-0000-000000000001/a.pdf','h1','00000000-0000-0000-0000-00000000000b'),
 ('10000000-0000-0000-0000-000000000001','C of O.pdf','title','10000000-0000-0000-0000-000000000001/b.pdf','h2','00000000-0000-0000-0000-00000000000b');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer invoices visible: ' || string_agg(description, ', ') from invoices;
select 'customer documents: ' || count(*) from documents;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select 'inspector documents: ' || string_agg(name, ', ') from documents;
select 'inspector invoices: ' || count(*) from invoices;
reset role;

\echo T13 activity feed: customer sees released + approvals, not drafts/defects
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer activity: ' || string_agg(kind, ', ' order by id) from activity;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select 'staff activity: ' || string_agg(kind, ', ' order by id) from activity;
reset role;

\echo T14 profile visibility: customer sees own, inspector C, staff; not customer F
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select 'customer sees profiles: ' || string_agg(full_name, ', ' order by full_name) from profiles;
reset role;
\echo T15 inspector D cannot add materials to a project they are not on (expect ERROR)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into inventory_items (project_id, material, unit) values ('10000000-0000-0000-0000-000000000001','Cement','bags');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into inventory_items (project_id, material, unit, qty_invoiced, qty_delivered) values ('10000000-0000-0000-0000-000000000001','Cement','bags',420,400);
select 'materials rows: ' || count(*) from inventory_items;
reset role;
