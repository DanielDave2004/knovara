begin;
create table if not exists public.quizzes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    title text not null,
    subject text not null,
    difficulty text not null,
    language text not null,
    filename text not null,
    questions jsonb not null check (jsonb_typeof(questions) = 'array'),
    created_at timestamptz not null default now()
);
create index if not exists quizzes_owner_date on public.quizzes (
    user_id, created_at desc
);
alter table public.quizzes enable row level security;
revoke all on public.quizzes from anon, authenticated;
grant select on public.quizzes to authenticated;
grant all on public.quizzes to service_role;
drop policy if exists quizzes_own on public.quizzes;
create policy quizzes_own on public.quizzes for select to authenticated using (
    (select auth.uid()) = user_id
);
create table if not exists public.generation_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    status text not null default 'started' check (
        status in ('started', 'success', 'failed')
    )
);
create index if not exists generation_date on public.generation_logs (
    created_at
);
create index if not exists generation_owner_date on public.generation_logs (
    user_id, created_at
);
alter table public.generation_logs enable row level security;
revoke all on public.generation_logs from anon, authenticated;
grant all on public.generation_logs to service_role;
create or replace function public.reserve_generation(
    p_user uuid, p_global integer
) returns uuid language plpgsql security definer set search_path
= '' as $$
declare result uuid; day_start timestamptz := date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
begin
 perform pg_advisory_xact_lock(824591);
 if (select count(*) from public.generation_logs where user_id=p_user and created_at>=day_start)>=5 then return null; end if;
 if (select count(*) from public.generation_logs where created_at>=day_start)>=p_global then return null; end if;
 if exists(select 1 from public.generation_logs where user_id=p_user and status='started' and created_at>now()-interval '3 minutes') then return null; end if;
 insert into public.generation_logs(user_id) values(p_user) returning id into result;
 return result;
end; $$;
revoke all on function public.reserve_generation(uuid, integer) from public,
anon,
authenticated;
grant execute on function public.reserve_generation(
    uuid, integer
) to service_role;
commit;
