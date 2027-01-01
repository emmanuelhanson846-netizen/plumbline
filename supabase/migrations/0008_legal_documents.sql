-- Plumbline: private legal documents (title papers, surveys, deeds, contracts, opinions).
--
-- Clients send their papers to the lawyer on a legal matter here instead of over WhatsApp.
-- A document is visible ONLY to the project's owner, the lawyer on that matter and
-- Plumbline staff: not the contractor, inspector, engineer, architect or project team.
--
-- Writes happen only on the server (service role), after the API has checked the
-- signed-in user's access, so there are no insert/update/delete policies. Rows are
-- immutable: a wrong upload is replaced by a new one, keeping the record intact.
-- Every upload and every time a document is opened is written to legal_document_access.

-- ============================================================ 1. who may see a matter
create or replace function public.can_see_legal_matter(p_matter_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.legal_matters m
    where m.id = p_matter_id
      and (public.is_staff() or public.is_project_customer(m.project_id) or m.lawyer_profile_id = auth.uid())
  )
$$;

-- ============================================================ 2. documents
create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references public.legal_matters (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  category text not null default 'other'
    check (category in ('title', 'survey', 'deed', 'contract', 'identity', 'receipt', 'opinion', 'other')),
  note text check (char_length(note) <= 500),
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  uploaded_by uuid not null references public.profiles (id),
  -- The version of the privacy notice the uploader acknowledged (see /privacy).
  privacy_notice_version text not null check (char_length(privacy_notice_version) <= 40),
  created_at timestamptz not null default now()
);
create index legal_documents_matter_idx on public.legal_documents (matter_id, created_at desc);
alter table public.legal_documents enable row level security;

create policy legal_documents_select on public.legal_documents
  for select to authenticated
  using (public.can_see_legal_matter(matter_id));

-- ============================================================ 3. access log
create table public.legal_document_access (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.legal_documents (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('uploaded', 'opened')),
  created_at timestamptz not null default now()
);
create index legal_document_access_doc_idx on public.legal_document_access (document_id, created_at desc);
alter table public.legal_document_access enable row level security;

create policy legal_document_access_select on public.legal_document_access
  for select to authenticated
  using (exists (
    select 1 from public.legal_documents d
    where d.id = document_id and public.can_see_legal_matter(d.matter_id)
  ));

-- ============================================================ 4. private bucket
-- No storage policies (same as 0003): uploads use one-time signed upload URLs and
-- files open through 60-second signed URLs, both issued by the server after the checks above.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'legal', 'legal', false, 26214400, -- 25 MB
  array[
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

-- ============================================================ 5. grants
revoke all on function public.can_see_legal_matter(uuid) from public, anon;
grant execute on function public.can_see_legal_matter(uuid) to authenticated;
