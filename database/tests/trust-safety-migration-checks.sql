-- Run after all database/migrations/*.sql have been applied to the disposable CI database.
do $$
begin
  if not exists (select 1 from pg_tables where schemaname='public' and tablename='profiles') then
    raise exception 'profiles table missing';
  end if;
  if not exists (select 1 from pg_tables where schemaname='public' and tablename='posts') then
    raise exception 'posts table missing';
  end if;
  if not exists (select 1 from pg_tables where schemaname='public' and tablename='post_comments') then
    raise exception 'post_comments table missing';
  end if;
  if not exists (select 1 from pg_tables where schemaname='public' and tablename='user_blocks') then
    raise exception 'user_blocks table missing';
  end if;
  if not exists (select 1 from pg_tables where schemaname='public' and tablename='content_reports') then
    raise exception 'content_reports table missing';
  end if;

  if not (select relrowsecurity from pg_class where oid='public.profiles'::regclass) then
    raise exception 'profiles RLS is not enabled';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.posts'::regclass) then
    raise exception 'posts RLS is not enabled';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.post_comments'::regclass) then
    raise exception 'post_comments RLS is not enabled';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.user_blocks'::regclass) then
    raise exception 'user_blocks RLS is not enabled';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.content_reports'::regclass) then
    raise exception 'content_reports RLS is not enabled';
  end if;

  if has_table_privilege('authenticated','public.profiles','UPDATE') then
    raise exception 'authenticated role still has unrestricted profile UPDATE';
  end if;
  if has_column_privilege('authenticated','public.profiles','account_status','UPDATE') then
    raise exception 'authenticated role can modify account_status';
  end if;
  if has_column_privilege('authenticated','public.profiles','display_name','UPDATE') is not true then
    raise exception 'authenticated role cannot update display_name';
  end if;
  if has_table_privilege('authenticated','public.posts','UPDATE') then
    raise exception 'authenticated role still has unrestricted post UPDATE';
  end if;
  if has_column_privilege('authenticated','public.posts','moderation_status','UPDATE') then
    raise exception 'authenticated role can modify moderation_status';
  end if;
  if has_table_privilege('authenticated','public.content_reports','INSERT') then
    raise exception 'authenticated role still has unrestricted report INSERT';
  end if;
  if has_column_privilege('authenticated','public.content_reports','status','INSERT') then
    raise exception 'authenticated role can set report review status';
  end if;


  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='private' and p.proname='tikora_accounts_block_each_other'
      and p.prosecdef is true
  ) then
    raise exception 'private reciprocal block-check helper missing';
  end if;
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='public' and p.proname='tikora_accounts_block_each_other'
  ) then
    raise exception 'block-check helper must not be exposed in public schema';
  end if;
  if exists (
    select 1
    from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
    where p.oid = 'private.tikora_accounts_block_each_other(uuid)'::regprocedure
      and acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
  ) then
    raise exception 'PUBLIC role can execute private block-check helper';
  end if;
  if not has_function_privilege('authenticated','private.tikora_accounts_block_each_other(uuid)','EXECUTE') then
    raise exception 'authenticated role cannot execute helper from row policies';
  end if;


  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='posts' and column_name='media_storage_path'
  ) then
    raise exception 'post media storage path column missing';
  end if;
  if not exists (
    select 1 from storage.buckets
    where id='tikora-media' and public is true and file_size_limit=262144000
  ) then
    raise exception 'TIKORA media bucket configuration missing';
  end if;
  if not (select relrowsecurity from pg_class where oid='storage.objects'::regclass) then
    raise exception 'storage.objects RLS is not enabled';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='TIKORA upload own media'
  ) then
    raise exception 'owner-scoped media upload policy missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='TIKORA delete own media objects'
  ) then
    raise exception 'owner-scoped media delete policy missing';
  end if;


  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='posts'
      and policyname='TIKORA active accounts publish posts' and permissive='RESTRICTIVE'
  ) then
    raise exception 'active-account post publishing guard missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='TIKORA active accounts upload media' and permissive='RESTRICTIVE'
  ) then
    raise exception 'active-account media upload guard missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles'
      and policyname='TIKORA active account visibility' and permissive='RESTRICTIVE'
  ) then
    raise exception 'restrictive profile moderation policy missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles'
      and policyname='TIKORA block profile visibility' and permissive='RESTRICTIVE'
  ) then
    raise exception 'restrictive profile block policy missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='posts'
      and policyname='TIKORA block post visibility' and permissive='RESTRICTIVE'
  ) then
    raise exception 'restrictive post block policy missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='post_comments'
      and policyname='TIKORA block comment visibility' and permissive='RESTRICTIVE'
  ) then
    raise exception 'restrictive comment block policy missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='live_sessions'
      and policyname='TIKORA active LIVE host visibility' and permissive='RESTRICTIVE'
  ) then
    raise exception 'restrictive LIVE moderation policy missing';
  end if;
end;
$$;

select 'TIKORA database migration checks passed' as result;
