-- Phase 11 creator analytics security contract.
-- Run only against a disposable Supabase database after the Phase 11 migration.
-- This test checks function metadata and grants; it does not create user data.
begin;
do $$
declare
  v_post_oid oid;
  v_live_oid oid;
  v_post_def text;
  v_live_def text;
  v_post_result text;
  v_live_result text;
  v_post_config text[];
  v_live_config text[];
  v_post_security_definer boolean;
  v_live_security_definer boolean;
begin
  select p.oid, p.prosecdef, p.proconfig, pg_get_functiondef(p.oid), pg_get_function_result(p.oid)
    into v_post_oid, v_post_security_definer, v_post_config, v_post_def, v_post_result
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'get_tikora_creator_post_analytics'
    and pg_get_function_identity_arguments(p.oid) = 'p_days integer';

  if v_post_oid is null then raise exception 'Creator post analytics RPC is missing'; end if;
  if not v_post_security_definer then raise exception 'Creator post analytics must be SECURITY DEFINER'; end if;
  if not (v_post_config @> array['search_path=""','row_security=off']) then
    raise exception 'Creator post analytics must lock search_path and disable row security for its owner-scoped aggregate';
  end if;
  if v_post_def not ilike '%auth.uid()%' or v_post_def ilike '%p_creator_id%' or v_post_def ilike '%p_user_id%' then
    raise exception 'Creator post analytics must derive ownership from auth.uid() and accept no arbitrary owner ID';
  end if;
  if v_post_result ilike '%user_id%' then raise exception 'Creator post analytics must not return viewer identities'; end if;
  if not has_function_privilege('authenticated', v_post_oid, 'EXECUTE') then
    raise exception 'Authenticated callers must be able to execute creator post analytics';
  end if;
  if has_function_privilege('anon', v_post_oid, 'EXECUTE') then
    raise exception 'Anonymous callers must not execute creator post analytics';
  end if;

  select p.oid, p.prosecdef, p.proconfig, pg_get_functiondef(p.oid), pg_get_function_result(p.oid)
    into v_live_oid, v_live_security_definer, v_live_config, v_live_def, v_live_result
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'get_tikora_creator_live_analytics'
    and pg_get_function_identity_arguments(p.oid) = 'p_days integer';

  if v_live_oid is null then raise exception 'Creator LIVE analytics RPC is missing'; end if;
  if not v_live_security_definer then raise exception 'Creator LIVE analytics must be SECURITY DEFINER'; end if;
  if not (v_live_config @> array['search_path=""','row_security=off']) then
    raise exception 'Creator LIVE analytics must lock search_path and disable row security for its host-scoped aggregate';
  end if;
  if v_live_def not ilike '%auth.uid()%' or v_live_def ilike '%p_creator_id%' or v_live_def ilike '%p_user_id%' then
    raise exception 'Creator LIVE analytics must derive ownership from auth.uid() and accept no arbitrary owner ID';
  end if;
  if v_live_result ilike '%user_id%' then raise exception 'Creator LIVE analytics must not return viewer identities'; end if;
  if not has_function_privilege('authenticated', v_live_oid, 'EXECUTE') then
    raise exception 'Authenticated callers must be able to execute creator LIVE analytics';
  end if;
  if has_function_privilege('anon', v_live_oid, 'EXECUTE') then
    raise exception 'Anonymous callers must not execute creator LIVE analytics';
  end if;

  if has_table_privilege('authenticated', 'public.live_room_viewer_activity', 'SELECT') then
    raise exception 'LIVE viewer activity must remain inaccessible through direct authenticated table reads';
  end if;
  if has_table_privilege('anon', 'public.live_room_viewer_activity', 'SELECT') then
    raise exception 'LIVE viewer activity must remain inaccessible through direct anonymous table reads';
  end if;
end
$$;
rollback;
