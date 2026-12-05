begin;
alter table public.quizzes add column if not exists favorite boolean not null default false,
add column if not exists archived boolean not null default false;
alter table public.quiz_attempts add column if not exists subject text not null default 'Uncategorized';
update public.quiz_attempts a set subject = q.subject
from public.quizzes q
where a.quiz_id = q.id and a.subject = 'Uncategorized';
alter table public.quiz_attempts alter column quiz_id drop not null;
alter table public.quiz_attempts drop constraint if exists quiz_attempts_quiz_id_fkey;
alter table public.quiz_attempts add constraint quiz_attempts_quiz_id_fkey foreign key (
    quiz_id
) references public.quizzes (id) on delete set null;
create index if not exists attempts_completed_owner on public.quiz_attempts (
    user_id, completed_at desc
);
create index if not exists quizzes_archive_owner on public.quizzes (
    user_id, archived, created_at desc
);
-- Only the trusted backend writes quiz data; existing owner-only SELECT policies remain.
commit;
