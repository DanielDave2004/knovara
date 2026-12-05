begin;
create table if not exists public.documents (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete restrict,
    filename text not null check (char_length(filename) between 1 and 255),
    extension text not null check (extension in ('pdf', 'docx', 'pptx')),
    size_bytes integer not null check (size_bytes between 1 and 10485760),
    object_path text not null unique check (
        object_path = user_id::text || '/' || id::text || '.' || extension
    ),
    status text not null default 'pending' check (
        status in ('pending', 'ready', 'deleting')
    ),
    created_at timestamptz not null default now()
);
create index if not exists documents_owner_date on public.documents (
    user_id, created_at desc
);
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select on public.documents to authenticated;
grant all on public.documents to service_role;
drop policy if exists documents_own on public.documents;
create policy documents_own on public.documents for select to authenticated using (
    (select auth.uid()) = user_id
);
-- Reserve storage atomically, including incomplete uploads. Keep below the shared free bucket quota.
create or replace function public.check_document_quota() returns trigger language plpgsql set search_path
= '' as $$
begin
 perform pg_advisory_xact_lock(824592);
 if (select count(*) from public.documents where user_id=new.user_id)>=10 or
    (select coalesce(sum(size_bytes),0) from public.documents where user_id=new.user_id)+new.size_bytes>52428800 or
    (select coalesce(sum(size_bytes),0) from public.documents)+new.size_bytes>524288000 then
   raise exception 'Document library quota reached' using errcode='P0001';
 end if;
 return new;
end; $$;
drop trigger if exists documents_quota on public.documents;
create trigger documents_quota before insert on public.documents for each row execute function public.check_document_quota();
insert into
    storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
    (
        'knovara-documents',
        'knovara-documents',
        false,
        10485760,
        array[
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ]
    )
on conflict (id) do update
    set
        public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists knovara_documents_read on storage.objects;
create policy knovara_documents_read on storage.objects for select to authenticated using (
    bucket_id = 'knovara-documents'
    and exists (
        select 1 from public.documents d
        where
            d.object_path = storage.objects.name
            and d.user_id = (select auth.uid())
            and d.status = 'ready'
    )
);
-- No authenticated insert/update/delete storage policy: the backend handles writes and quotas.
commit;
