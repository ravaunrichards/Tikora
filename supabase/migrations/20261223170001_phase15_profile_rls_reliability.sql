-- Phase 15: separate anonymous and authenticated profile reads.
-- Avoid evaluating the blocks table from an anonymous RLS policy. The blocks
-- table remains private; authenticated block checks use the hardened definer RPC.
begin;

drop policy if exists "profiles are visible to the community" on public.profiles;
drop policy if exists "active accounts are visible in public profile reads" on public.profiles;

create policy "anonymous visitors can read active profiles"
  on public.profiles
  for select
  to anon
  using (private.is_tikora_account_active(id));

create policy "authenticated users can read active unblocked profiles"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (
      private.is_tikora_account_active(id)
      and not public.is_tikora_user_blocked(id)
    )
  );

comment on policy "anonymous visitors can read active profiles" on public.profiles
  is 'Anonymous profile reads are limited to active accounts and do not query the private blocks table.';
comment on policy "authenticated users can read active unblocked profiles" on public.profiles
  is 'Authenticated profile reads exclude inactive accounts and either-direction blocks, while preserving access to the caller own profile.';

do $verification$
declare
  v_profiles_rls boolean;
  v_blocks_rls boolean;
  v_anon_policy_count integer;
  v_auth_policy_count integer;
  v_legacy_policy_count integer;
begin
  select relrowsecurity into v_profiles_rls
  from pg_class where oid = 'public.profiles'::regclass;

  select relrowsecurity into v_blocks_rls
  from pg_class where oid = 'public.blocks'::regclass;

  if not coalesce(v_profiles_rls, false) or not coalesce(v_blocks_rls, false) then
    raise exception 'Phase 15 regression: profiles and blocks must both keep RLS enabled';
  end if;

  select count(*) into v_anon_policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles'
    and policyname = 'anonymous visitors can read active profiles'
    and 'anon' = any(roles);

  select count(*) into v_auth_policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles'
    and policyname = 'authenticated users can read active unblocked profiles'
    and 'authenticated' = any(roles);

  select count(*) into v_legacy_policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles'
    and policyname in (
      'profiles are visible to the community',
      'active accounts are visible in public profile reads'
    );

  if v_anon_policy_count <> 1 or v_auth_policy_count <> 1 or v_legacy_policy_count <> 0 then
    raise exception 'Phase 15 regression: profile SELECT policies were not split by role as expected';
  end if;

  if has_function_privilege('anon', 'public.is_tikora_user_blocked(uuid)'::regprocedure, 'EXECUTE') then
    raise exception 'Phase 15 regression: anonymous users must not execute the block-status RPC';
  end if;

  if not has_function_privilege('authenticated', 'public.is_tikora_user_blocked(uuid)'::regprocedure, 'EXECUTE') then
    raise exception 'Phase 15 regression: authenticated users must retain the block-status helper required by RLS';
  end if;

  if not has_function_privilege('anon', 'private.is_tikora_account_active(uuid)'::regprocedure, 'EXECUTE') then
    raise exception 'Phase 15 regression: anonymous profile policy cannot evaluate the private account-status helper';
  end if;
end;
$verification$;

commit;
