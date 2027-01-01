-- Plumbline: private storage buckets.
-- There are deliberately NO storage policies for these buckets. Browsers upload with
-- one-time signed upload URLs issued by the server, and files are viewed through
-- short-lived signed URLs, after the server has checked the user's access in the database.

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('evidence', 'evidence', false, 52428800),   -- 50 MB: inspection photos and videos
  ('documents', 'documents', false, 26214400)  -- 25 MB: drawings, contracts, receipts
on conflict (id) do nothing;
