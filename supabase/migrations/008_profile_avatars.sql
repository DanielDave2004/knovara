-- Apply before deploying the updated frontend. Existing profiles retain their names.
begin;
alter table public.profiles add column if not exists avatar_id text;
alter table public.profiles drop constraint if exists profiles_avatar_id_check;
alter table public.profiles add constraint profiles_avatar_id_check check (
    avatar_id is null
    or avatar_id in (
        'male-1',
        'male-2',
        'male-3',
        'male-4',
        'male-5',
        'female-1',
        'female-2',
        'female-3',
        'female-4',
        'female-5'
    )
);
grant update (avatar_id) on public.profiles to authenticated;
-- Existing owner-only SELECT and UPDATE RLS policies remain in effect.
commit;
