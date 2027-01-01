-- Consultation bookings from the website form. Visitors say when suits them; staff agree the time.
alter table public.leads
  add column if not exists preferred_date date,
  add column if not exists preferred_time text check (preferred_time in ('morning', 'afternoon', 'evening')),
  add column if not exists consultation_at timestamptz;

-- Visitors can ask for a time but can't set the agreed one.
drop policy leads_public_insert on public.leads;
create policy leads_public_insert on public.leads
  for insert to anon, authenticated
  with check (status = 'new' and estimated_value_ngn is null and consultation_at is null);
