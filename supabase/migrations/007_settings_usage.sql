begin;
-- Expose only the caller's count, not generation log rows or global usage.
create or replace function public.my_generation_usage() returns integer
language sql stable security definer set search_path = '' as $$
 select count(*)::integer from public.generation_logs
 where user_id=(select auth.uid())
 and created_at >= (date_trunc('day',now() at time zone 'UTC') at time zone 'UTC');
$$;
revoke all on function public.my_generation_usage() from public, anon;
grant execute on function public.my_generation_usage() to authenticated;
commit;
