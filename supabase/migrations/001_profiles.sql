-- Run in Supabase SQL Editor as the project owner.
begin;
create table if not exists public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text not null default '' check (char_length(full_name) <= 100),
    created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (
    (select auth.uid()) = id
);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using (
    (select auth.uid()) = id
) with check ((select auth.uid()) = id);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path
= '' as $$
begin
 insert into public.profiles(id, full_name) values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',''),100)) on conflict (id) do nothing;
 return new;
end;
$$;
revoke execute on function public.handle_new_user() from public,
anon,
authenticated;
drop trigger if exists knovara_new_user on auth.users;
create trigger knovara_new_user after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles (id, full_name)
select
    id,
    left(
        coalesce(
            raw_user_meta_data ->> 'full_name',
            raw_user_meta_data ->> 'name',
            ''
        ),
        100
    )
from auth.users on conflict (id) do nothing;
commit;
