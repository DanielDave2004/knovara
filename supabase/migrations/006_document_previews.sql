begin;
-- DOCX and PPTX files get a PDF preview made by the backend (LibreOffice). PDFs keep these columns empty.
alter table public.documents
add column if not exists preview_path text,
add column if not exists preview_status text,
add column if not exists preview_updated_at timestamptz;
alter table public.documents drop constraint if exists documents_preview_status_check;
alter table public.documents add constraint documents_preview_status_check check (
    preview_status in ('pending', 'ready', 'failed')
);
alter table public.documents drop constraint if exists documents_preview_path_check;
alter table public.documents add constraint documents_preview_path_check check (
    preview_path is null
    or preview_path = user_id::text || '/' || id::text || '.preview.pdf'
);
-- Owners can read their own preview file. Writes stay with the backend, like the original files.
drop policy if exists knovara_documents_preview_read on storage.objects;
create policy knovara_documents_preview_read on storage.objects for select to authenticated using (
    bucket_id = 'knovara-documents'
    and exists (
        select 1 from public.documents d
        where
            d.preview_path = storage.objects.name
            and d.user_id = (select auth.uid())
            and d.status = 'ready'
            and d.preview_status = 'ready'
    )
);
commit;
