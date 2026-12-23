-- Phase 15 database regression checks. Run after applying the matching migration.
do $test$
declare
  v_definition text;
  v_bad_admin_grants integer;
  v_rls_disabled_count integer;
begin
  select pg_get_functiondef(
    'public.get_tikora_weekly_league_rankings_by_division(text,integer)'::regprocedure
  ) into v_definition;

  if position('profile_private' in v_definition) = 0 then
    raise exception 'FAIL: private profiles are not excluded from division leaderboard';
  end if;
  if position('is_tikora_account_active' in v_definition) = 0 then
    raise exception 'FAIL: inactive accounts are not excluded from division leaderboard';
  end if;

  if has_function_privilege('anon', 'public.is_tikora_account_active(uuid)'::regprocedure, 'EXECUTE') then
    raise exception 'FAIL: anonymous role can execute internal account-status helper';
  end if;

  select count(*) into v_bad_admin_grants
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and p.proname like 'admin\_%' escape '\'
    and has_function_privilege('anon', p.oid, 'EXECUTE');

  if v_bad_admin_grants > 0 then
    raise exception 'FAIL: % SECURITY DEFINER admin RPCs are executable by anon', v_bad_admin_grants;
  end if;

  select count(*) into v_rls_disabled_count
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

  if v_rls_disabled_count > 0 then
    raise exception 'FAIL: % public tables have RLS disabled', v_rls_disabled_count;
  end if;
end;
$test$;
