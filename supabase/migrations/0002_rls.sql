-- Plumbline: row-level security. Every table is locked down; access is granted per role.
-- Roles: customer (owns projects), inspector (assigned visits), ops/admin (staff).

alter table public.profiles enable row level security;
alter table public.partners enable row level security;
alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.inspection_visits enable row level security;
alter table public.inspection_reports enable row level security;
alter table public.report_addenda enable row level security;
alter table public.defects enable row level security;
alter table public.media enable row level security;
alter table public.documents enable row level security;
alter table public.expenses enable row level security;
alter table public.invoices enable row level security;
alter table public.approvals enable row level security;
alter table public.inventory_items enable row level security;
alter table public.equipment enable row level security;
alter table public.safety_observations enable row level security;
alter table public.activity enable row level security;
alter table public.leads enable row level security;

-- profiles ------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated using (public.can_see_profile(id));
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- partners (verification records): staff only ----------------------------
create policy partners_staff on public.partners
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- projects ------------------------------------------------------------
create policy projects_select on public.projects
  for select to authenticated using (public.can_view_project(id));
create policy projects_staff_insert on public.projects
  for insert to authenticated with check (public.is_staff());
create policy projects_staff_update on public.projects
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy projects_staff_delete on public.projects
  for delete to authenticated using (public.is_staff());

-- milestones ------------------------------------------------------------
create policy milestones_select on public.milestones
  for select to authenticated using (public.can_view_project(project_id));
create policy milestones_staff_write on public.milestones
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- inspection visits -------------------------------------------------------
create policy visits_select on public.inspection_visits
  for select to authenticated
  using (public.is_staff() or inspector_id = auth.uid() or public.is_project_customer(project_id));
create policy visits_staff_write on public.inspection_visits
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- inspection reports ------------------------------------------------------
create policy reports_select on public.inspection_reports
  for select to authenticated using (public.can_view_report(id));
-- the assigned inspector creates and edits the draft; submitting goes through submit_report()
create policy reports_inspector_insert on public.inspection_reports
  for insert to authenticated
  with check (
    status = 'draft'
    and exists (
      select 1 from public.inspection_visits v
      where v.id = visit_id and v.inspector_id = auth.uid() and v.project_id = inspection_reports.project_id
    )
  );
create policy reports_inspector_update on public.inspection_reports
  for update to authenticated
  using (
    status = 'draft'
    and exists (select 1 from public.inspection_visits v where v.id = visit_id and v.inspector_id = auth.uid())
  )
  with check (
    status = 'draft'
    and exists (select 1 from public.inspection_visits v where v.id = visit_id and v.inspector_id = auth.uid())
  );

-- addenda -----------------------------------------------------------------
create policy addenda_select on public.report_addenda
  for select to authenticated using (public.can_view_report(report_id));
create policy addenda_insert on public.report_addenda
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      public.is_staff()
      or exists (
        select 1 from public.inspection_reports r
        join public.inspection_visits v on v.id = r.visit_id
        where r.id = report_id and v.inspector_id = auth.uid()
      )
    )
  );

-- defects -----------------------------------------------------------------
create policy defects_select on public.defects
  for select to authenticated using (public.can_view_report(report_id));
create policy defects_inspector_insert on public.defects
  for insert to authenticated
  with check (exists (
    select 1 from public.inspection_reports r
    join public.inspection_visits v on v.id = r.visit_id
    where r.id = report_id and r.project_id = defects.project_id
      and r.status = 'draft' and v.inspector_id = auth.uid()
  ));
create policy defects_inspector_delete on public.defects
  for delete to authenticated
  using (exists (
    select 1 from public.inspection_reports r
    join public.inspection_visits v on v.id = r.visit_id
    where r.id = report_id and r.status = 'draft' and v.inspector_id = auth.uid()
  ));
create policy defects_staff_update on public.defects
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- media (evidence) -----------------------------------------------------------
-- No insert/update/delete policies: evidence is written only by the server
-- (/api/uploads/finalize) after it hashes the file, so clients cannot fake hashes or times.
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
      )
    )
  );

-- documents ------------------------------------------------------------------
-- Inspectors only see technical documents, never title or contract papers.
create policy documents_select on public.documents
  for select to authenticated
  using (
    public.is_staff()
    or public.is_project_customer(project_id)
    or (public.is_project_inspector(project_id) and category in ('drawing', 'permit', 'report'))
  );
create policy documents_staff_delete on public.documents
  for delete to authenticated using (public.is_staff());

-- expenses ---------------------------------------------------------------------
create policy expenses_select on public.expenses
  for select to authenticated using (public.is_staff() or public.is_project_customer(project_id));
create policy expenses_insert on public.expenses
  for insert to authenticated
  with check (recorded_by = auth.uid() and (public.is_staff() or public.is_project_customer(project_id)));
create policy expenses_update on public.expenses
  for update to authenticated
  using (public.is_staff() or recorded_by = auth.uid())
  with check (public.is_staff() or recorded_by = auth.uid());
create policy expenses_delete on public.expenses
  for delete to authenticated using (public.is_staff() or recorded_by = auth.uid());

-- invoices (Plumbline's own fees) ----------------------------------------------
create policy invoices_select on public.invoices
  for select to authenticated
  using (public.is_staff() or (public.is_project_customer(project_id) and status <> 'draft'));
create policy invoices_staff_write on public.invoices
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- approvals: staff create, customers decide through decide_approval() -------------
create policy approvals_select on public.approvals
  for select to authenticated using (public.is_staff() or public.is_project_customer(project_id));
create policy approvals_staff_write on public.approvals
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- materials reconciliation ---------------------------------------------------------
create policy inventory_select on public.inventory_items
  for select to authenticated using (public.can_view_project(project_id));
create policy inventory_insert on public.inventory_items
  for insert to authenticated
  with check (public.is_staff() or public.is_project_inspector(project_id));
create policy inventory_update on public.inventory_items
  for update to authenticated
  using (public.is_staff() or public.is_project_inspector(project_id))
  with check (public.is_staff() or public.is_project_inspector(project_id));
create policy inventory_delete on public.inventory_items
  for delete to authenticated using (public.is_staff());

-- equipment register ------------------------------------------------------------------
create policy equipment_select on public.equipment
  for select to authenticated using (public.is_staff() or assigned_to = auth.uid());
create policy equipment_staff_write on public.equipment
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- safety observations ---------------------------------------------------------------------
create policy safety_select on public.safety_observations
  for select to authenticated
  using (
    public.is_staff()
    or public.is_project_inspector(project_id)
    or (public.is_project_customer(project_id) and (visit_id is null or public.is_released_visit(visit_id)))
  );
create policy safety_insert on public.safety_observations
  for insert to authenticated
  with check (reported_by = auth.uid() and (public.is_staff() or public.is_project_inspector(project_id)));
create policy safety_staff_update on public.safety_observations
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- activity feed (written only by triggers) ---------------------------------------------------
create policy activity_select on public.activity
  for select to authenticated
  using (
    public.is_staff()
    or public.is_project_inspector(project_id)
    or (public.is_project_customer(project_id) and visible_to_customer)
  );

-- leads: anyone may submit the website form; only staff can read ----------------------------
create policy leads_public_insert on public.leads
  for insert to anon, authenticated with check (status = 'new' and estimated_value_ngn is null);
create policy leads_staff_select on public.leads
  for select to authenticated using (public.is_staff());
create policy leads_staff_update on public.leads
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy leads_staff_delete on public.leads
  for delete to authenticated using (public.is_staff());
