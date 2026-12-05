begin;
create or replace function public.reserve_generation_v2(
    p_user uuid, p_global integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result uuid; day_start timestamptz := date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
begin
 perform pg_advisory_xact_lock(824591);
 update public.generation_logs set status='failed' where user_id=p_user and status='started' and created_at<=now()-interval '5 minutes';
 if exists(select 1 from public.generation_logs where user_id=p_user and status='started') then return jsonb_build_object('reason','running'); end if;
 if (select count(*) from public.generation_logs where user_id=p_user and created_at>=day_start and status='success')>=5 then return jsonb_build_object('reason','personal_limit'); end if;
 if (select count(*) from public.generation_logs where user_id=p_user and created_at>=day_start)>=10 then return jsonb_build_object('reason','attempt_limit'); end if;
 if (select count(*) from public.generation_logs where created_at>=day_start)>=greatest(1,least(100,p_global)) then return jsonb_build_object('reason','global_limit'); end if;
 insert into public.generation_logs(user_id) values(p_user) returning id into result;
 return jsonb_build_object('id',result);
end; $$;
revoke all on function public.reserve_generation_v2(uuid, integer) from public,
anon,
authenticated;
grant execute on function public.reserve_generation_v2(
    uuid, integer
) to service_role;
create or replace function public.my_generation_usage() returns integer language sql stable security definer set search_path
= '' as $$
 select count(*)::integer from public.generation_logs where user_id=(select auth.uid()) and status='success' and created_at >= (date_trunc('day',now() at time zone 'UTC') at time zone 'UTC');
$$;
revoke all on function public.my_generation_usage() from public, anon;
grant execute on function public.my_generation_usage() to authenticated;
commit;
