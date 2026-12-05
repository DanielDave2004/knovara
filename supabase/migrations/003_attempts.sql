begin;
create table if not exists public.quiz_attempts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    quiz_id uuid not null references public.quizzes (id) on delete cascade,
    title text not null,
    questions jsonb not null,
    mode text not null check (mode in ('practice', 'exam')),
    started_at timestamptz not null default now(),
    deadline timestamptz,
    completed_at timestamptz,
    answers jsonb not null default '{}'::jsonb,
    flags jsonb not null default '[]'::jsonb,
    score integer,
    total integer not null check (total > 0),
    correct_count integer,
    incorrect_count integer,
    unanswered_count integer,
    revision integer not null default 0
);
create unique index if not exists attempt_active on public.quiz_attempts (
    user_id, quiz_id
) where completed_at is null;
create index if not exists attempts_owner_date on public.quiz_attempts (
    user_id, started_at desc
);
alter table public.quiz_attempts enable row level security;
revoke all on public.quiz_attempts from anon, authenticated;
grant select on public.quiz_attempts to authenticated;
grant all on public.quiz_attempts to service_role;
drop policy if exists attempts_own on public.quiz_attempts;
create policy attempts_own on public.quiz_attempts for select to authenticated using (
    (select auth.uid()) = user_id
);
commit;
