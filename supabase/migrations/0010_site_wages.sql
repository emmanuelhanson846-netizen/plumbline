-- Site wages: the labour money an owner releases, the workers on site and what each was paid.
-- Plumbline doesn't hold this money. These tables are the record that the owner, the site lead
-- and Plumbline staff all see.

create table public.site_floats (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  funded_ngn bigint not null default 0 check (funded_ngn >= 0),
  funded_by text,
  last_funded_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);

create table public.site_workers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  trade text check (char_length(trade) <= 60),
  daily_rate_ngn bigint check (daily_rate_ngn >= 0),
  phone text check (char_length(phone) <= 40),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.worker_payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  worker_id uuid references public.site_workers (id) on delete set null,
  worker_name text,
  trade text,
  days numeric(6, 2) check (days >= 0),
  amount_ngn bigint not null check (amount_ngn > 0),
  method text not null default 'bank_transfer' check (method in ('bank_transfer', 'cash')),
  status text not null default 'paid' check (status in ('paid', 'cancelled')),
  paid_by uuid references public.profiles (id),
  paid_by_name text,
  paid_at timestamptz not null default now(),
  note text check (char_length(note) <= 500)
);
create index on public.site_workers (project_id);
create index on public.worker_payments (project_id, paid_at desc);

-- Who paid comes from the signed-in account, and two payments at once can't overspend the float.
create function public.check_worker_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_funded bigint; v_spent bigint;
begin
  select funded_ngn into v_funded from public.site_floats where project_id = new.project_id for update;
  select coalesce(sum(amount_ngn), 0) into v_spent from public.worker_payments where project_id = new.project_id and status = 'paid';
  if new.amount_ngn > coalesce(v_funded, 0) - v_spent then
    raise exception 'That is more than the float balance';
  end if;
  new.status := 'paid';
  new.paid_at := now();
  new.paid_by := auth.uid();
  new.paid_by_name := (select full_name from public.profiles where id = auth.uid());
  return new;
end $$;
create trigger worker_payments_check before insert on public.worker_payments
  for each row execute function public.check_worker_payment();

alter table public.site_floats enable row level security;
alter table public.site_workers enable row level security;
alter table public.worker_payments enable row level security;

create policy floats_select on public.site_floats for select to authenticated
  using (public.is_staff() or public.is_project_customer(project_id) or public.is_project_member(project_id, array['engineer', 'inspector']));
create policy workers_select on public.site_workers for select to authenticated
  using (public.is_staff() or public.is_project_customer(project_id) or public.is_project_member(project_id, array['engineer', 'inspector']));
create policy workers_insert on public.site_workers for insert to authenticated
  with check (public.is_project_member(project_id, array['engineer', 'inspector']));
create policy worker_payments_select on public.worker_payments for select to authenticated
  using (public.is_staff() or public.is_project_customer(project_id) or public.is_project_member(project_id, array['engineer', 'inspector']));
create policy worker_payments_insert on public.worker_payments for insert to authenticated
  with check (public.is_project_member(project_id, array['engineer', 'inspector']));
-- No update or delete policies: a recorded payment stays on record.

-- ------------------------------------------------------------ asking the owner for more
alter table public.approvals add column if not exists float_topup boolean not null default false;

create function public.request_float_topup(p_project_id uuid, p_amount bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if not public.is_active_account() or not public.is_project_member(p_project_id, array['engineer', 'inspector']) then
    raise exception 'Only the site lead can ask for a top-up';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter how much to request'; end if;
  if exists (select 1 from public.approvals where project_id = p_project_id and float_topup and status = 'pending') then
    raise exception 'The owner already has a top-up request waiting';
  end if;
  select full_name into v_name from public.profiles where id = auth.uid();
  insert into public.approvals (project_id, title, kind, amount_ngn, requested_by_name, description, created_by, float_topup)
  values (p_project_id, 'Top up the site float for workers’ wages', 'payment_request', p_amount, v_name,
          'If you approve, this is recorded as released to the site lead. Send them the money yourself.', auth.uid(), true);
end $$;

create function public.apply_float_topup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.float_topup and new.status = 'approved' and old.status = 'pending' then
    insert into public.site_floats (project_id, funded_ngn, funded_by, last_funded_at)
    values (new.project_id, new.amount_ngn, (select full_name from public.profiles where id = new.decided_by), now())
    on conflict (project_id) do update
      set funded_ngn = public.site_floats.funded_ngn + excluded.funded_ngn, funded_by = excluded.funded_by, last_funded_at = now();
  end if;
  return new;
end $$;
create trigger approvals_float_topup after update on public.approvals
  for each row execute function public.apply_float_topup();

-- The same suspended-account rule as every other table (see 0009, part 6).
do $$
declare t text;
begin
  foreach t in array array['site_floats', 'site_workers', 'worker_payments'] loop
    execute format('create policy active_account_only on public.%I as restrictive for all to authenticated using (public.is_active_account()) with check (public.is_active_account())', t);
  end loop;
end $$;

revoke all on function public.request_float_topup(uuid, bigint), public.check_worker_payment(), public.apply_float_topup() from public, anon;
grant execute on function public.request_float_topup(uuid, bigint) to authenticated;
