-- Phase 11 creator analytics security contract.
-- Run only against a disposable Supabase database after the Phase 11 migration.
-- These assertions check function metadata, ownership scoping and grants; they create no user data.

begin;

select plan(16);

select ok(
  to_regprocedure('public.get_tikora_creator_post_analytics(integer)') is not null,
  'Creator post analytics RPC exists'
);
select ok(
  (select p.prosecdef from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_post_analytics(integer)')),
  'Creator post analytics runs as SECURITY DEFINER'
);
select ok(
  (select p.proconfig @> array['search_path=""','row_security=off'] from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_post_analytics(integer)')),
  'Creator post analytics fixes search_path and row_security'
);
select ok(
  (select pg_get_functiondef(p.oid) ilike '%auth.uid()%'
      and pg_get_functiondef(p.oid) not ilike '%p_creator_id%'
      and pg_get_functiondef(p.oid) not ilike '%p_user_id%'
   from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_post_analytics(integer)')),
  'Creator post analytics derives ownership from auth.uid() and accepts no arbitrary owner ID'
);
select ok(
  (select pg_get_function_result(p.oid) not ilike '%user_id%'
   from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_post_analytics(integer)')),
  'Creator post analytics does not return viewer identities'
);
select ok(
  has_function_privilege('authenticated', 'public.get_tikora_creator_post_analytics(integer)', 'EXECUTE'),
  'Authenticated callers can execute creator post analytics'
);
select ok(
  not has_function_privilege('anon', 'public.get_tikora_creator_post_analytics(integer)', 'EXECUTE'),
  'Anonymous callers cannot execute creator post analytics'
);

select ok(
  to_regprocedure('public.get_tikora_creator_live_analytics(integer)') is not null,
  'Creator LIVE analytics RPC exists'
);
select ok(
  (select p.prosecdef from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_live_analytics(integer)')),
  'Creator LIVE analytics runs as SECURITY DEFINER'
);
select ok(
  (select p.proconfig @> array['search_path=""','row_security=off'] from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_live_analytics(integer)')),
  'Creator LIVE analytics fixes search_path and row_security'
);
select ok(
  (select pg_get_functiondef(p.oid) ilike '%auth.uid()%'
      and pg_get_functiondef(p.oid) not ilike '%p_creator_id%'
      and pg_get_functiondef(p.oid) not ilike '%p_user_id%'
   from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_live_analytics(integer)')),
  'Creator LIVE analytics derives ownership from auth.uid() and accepts no arbitrary owner ID'
);
select ok(
  (select pg_get_function_result(p.oid) not ilike '%user_id%'
   from pg_proc p where p.oid = to_regprocedure('public.get_tikora_creator_live_analytics(integer)')),
  'Creator LIVE analytics does not return viewer identities'
);
select ok(
  has_function_privilege('authenticated', 'public.get_tikora_creator_live_analytics(integer)', 'EXECUTE'),
  'Authenticated callers can execute creator LIVE analytics'
);
select ok(
  not has_function_privilege('anon', 'public.get_tikora_creator_live_analytics(integer)', 'EXECUTE'),
  'Anonymous callers cannot execute creator LIVE analytics'
);

select ok(
  not has_table_privilege('authenticated', 'public.live_room_viewer_activity', 'SELECT'),
  'Authenticated callers cannot directly read LIVE viewer activity'
);
select ok(
  not has_table_privilege('anon', 'public.live_room_viewer_activity', 'SELECT'),
  'Anonymous callers cannot directly read LIVE viewer activity'
);

select * from finish();

rollback;
