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

  if not exists (select 1 from pg_tables where schemaname='public' and tablename='conversations')
    or not exists (select 1 from pg_tables where schemaname='public' and tablename='conversation_participants')
    or not exists (select 1 from pg_tables where schemaname='public' and tablename='direct_messages') then
    raise exception 'direct messaging tables missing';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.conversations'::regclass)
    or not (select relrowsecurity from pg_class where oid='public.conversation_participants'::regclass)
    or not (select relrowsecurity from pg_class where oid='public.direct_messages'::regclass) then
    raise exception 'direct messaging RLS is not enabled';
  end if;
  if has_table_privilege('anon','public.direct_messages','SELECT')
    or has_table_privilege('anon','public.conversations','SELECT') then
    raise exception 'anonymous role can read private messages or conversations';
  end if;
  if has_table_privilege('authenticated','public.conversations','INSERT')
    or has_table_privilege('authenticated','public.conversation_participants','INSERT')
    or has_table_privilege('authenticated','public.direct_messages','DELETE') then
    raise exception 'client has unsafe direct messaging table privileges';
  end if;
  if not has_column_privilege('authenticated','public.direct_messages','body','INSERT')
    or has_column_privilege('authenticated','public.direct_messages','read_at','INSERT') then
    raise exception 'direct message insert column grants are unsafe';
  end if;
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='tikora_start_direct_conversation'
      and p.prosecdef is true
  ) then
    raise exception 'secure direct conversation RPC missing';
  end if;
  if exists (
    select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) acl
    where p.oid='public.tikora_start_direct_conversation(uuid)'::regprocedure
      and acl.grantee=0 and acl.privilege_type='EXECUTE'
  ) then
    raise exception 'PUBLIC role can execute direct conversation RPC';
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='direct_messages'
      and policyname='TIKORA participants read direct messages'
  ) then
    raise exception 'participant-only direct message read policy missing';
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
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='private' and p.proname='tikora_can_comment_on_post'
      and p.prosecdef is true
  ) then
    raise exception 'private comment eligibility helper missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='post_comments'
      and policyname='TIKORA comment target allowed' and permissive='RESTRICTIVE'
  ) then
    raise exception 'restrictive comment target guard missing';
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


-- Verify secure TIKORA LIVE co-host workflow contracts.
do $cohost_catalog$
declare
  routine text;
begin
  if not exists (
    select 1 from pg_tables where schemaname='public' and tablename='live_cohost_invitations'
  ) then raise exception 'LIVE co-host invitation table missing'; end if;

  if not (select relrowsecurity from pg_class where oid='public.live_cohost_invitations'::regclass) then
    raise exception 'LIVE co-host invitations RLS is not enabled';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='live_sessions'
      and column_name='cohost_layout'
  ) then raise exception 'LIVE co-host layout setting missing'; end if;

  if has_table_privilege('authenticated','public.live_cohost_invitations','INSERT')
    or has_table_privilege('authenticated','public.live_cohost_invitations','UPDATE')
    or has_table_privilege('authenticated','public.live_cohost_invitations','DELETE') then
    raise exception 'Clients have unsafe direct co-host invitation write privileges';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='live_cohost_invitations'
      and policyname='TIKORA cohost invitations visible to parties'
  ) then raise exception 'Co-host invitation party-only read policy missing'; end if;

  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and p.proname='tikora_is_active_live_participant'
      and p.prosecdef is true
  ) then raise exception 'Private active LIVE participant lookup missing'; end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='live_sessions'
      and policyname='TIKORA active LIVE participants can read session'
  ) then raise exception 'Active LIVE participant session read policy missing'; end if;

  foreach routine in array array[
    'public.tikora_set_live_cohost_layout(uuid,text)',
    'public.tikora_invite_live_cohost(uuid,uuid)',
    'public.tikora_respond_live_cohost_invitation(uuid,boolean)',
    'public.tikora_remove_live_cohost(uuid,uuid)',
    'public.tikora_leave_live_cohost(uuid)'
  ] loop
    if not exists (
      select 1 from pg_proc p
      where p.oid = routine::regprocedure and p.prosecdef is true
    ) then raise exception 'Secure co-host RPC missing or not SECURITY DEFINER: %', routine; end if;

    if exists (
      select 1 from pg_proc p
      cross join lateral aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) acl
      where p.oid = routine::regprocedure and acl.grantee=0 and acl.privilege_type='EXECUTE'
    ) then raise exception 'PUBLIC can execute co-host RPC: %', routine; end if;

    if not has_function_privilege('authenticated', routine, 'EXECUTE') then
      raise exception 'Authenticated users cannot execute co-host RPC: %', routine;
    end if;
  end loop;
end;
$cohost_catalog$;


-- Verify explicit Team A / Team B assignment for 2v2 co-host mode.
do $cohost_teams$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='live_participants' and column_name='team_side'
  ) then raise exception 'LIVE co-host team assignment column missing'; end if;

  if not exists (
    select 1 from pg_trigger
    where tgrelid='public.live_participants'::regclass
      and tgname='tikora_clear_inactive_cohost_team' and not tgisinternal
  ) then raise exception 'Co-host team cleanup trigger missing'; end if;

  if not exists (
    select 1 from pg_proc p
    where p.oid='public.tikora_assign_live_cohost_team(uuid,uuid,text)'::regprocedure
      and p.prosecdef is true
  ) then raise exception 'Secure co-host team assignment RPC missing'; end if;

  if exists (
    select 1 from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) acl
    where p.oid='public.tikora_assign_live_cohost_team(uuid,uuid,text)'::regprocedure
      and acl.grantee=0 and acl.privilege_type='EXECUTE'
  ) then raise exception 'PUBLIC can execute co-host team assignment RPC'; end if;

  if not has_function_privilege('authenticated','public.tikora_assign_live_cohost_team(uuid,uuid,text)','EXECUTE') then
    raise exception 'Authenticated users cannot execute co-host team assignment RPC'; end if;
end;
$cohost_teams$;


-- Verify least-privilege grants on LIVE tables.
do $live_grants$
begin
  if not has_table_privilege('anon','public.live_sessions','SELECT')
    or not has_table_privilege('authenticated','public.live_sessions','SELECT') then
    raise exception 'LIVE session discovery SELECT grants are missing';
  end if;
  if not has_table_privilege('authenticated','public.live_participants','SELECT')
    or has_table_privilege('anon','public.live_participants','SELECT') then
    raise exception 'LIVE participant SELECT grants are unsafe';
  end if;
  if has_table_privilege('authenticated','public.live_sessions','INSERT')
    or has_table_privilege('authenticated','public.live_sessions','UPDATE')
    or has_table_privilege('authenticated','public.live_participants','INSERT')
    or has_table_privilege('authenticated','public.live_participants','UPDATE') then
    raise exception 'Clients can directly mutate LIVE sessions or participant roles';
  end if;
  if not has_table_privilege('authenticated','public.live_chat_messages','SELECT')
    or not has_column_privilege('authenticated','public.live_chat_messages','body','INSERT')
    or has_column_privilege('authenticated','public.live_chat_messages','is_pinned','INSERT') then
    raise exception 'LIVE chat grants are missing or overly broad';
  end if;
  if not has_table_privilege('anon','public.live_gifts','SELECT')
    or not has_table_privilege('authenticated','public.live_battles','SELECT') then
    raise exception 'Public LIVE gift/battle read grants are missing';
  end if;
  if not has_column_privilege('authenticated','public.live_reports','category','INSERT')
    or has_column_privilege('authenticated','public.live_reports','status','INSERT') then
    raise exception 'LIVE report insert grants are missing or allow status spoofing';
  end if;
  if not has_table_privilege('authenticated','public.live_cohost_invitations','SELECT')
    or has_table_privilege('authenticated','public.live_cohost_invitations','INSERT') then
    raise exception 'Co-host invitation grants are missing or allow direct writes';
  end if;
end;
$live_grants$;


-- Verify visibility-aware LIVE chat policies.
do $live_chat_policies$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='live_chat_messages'
      and policyname='TIKORA authorized viewers read LIVE chat'
  ) then raise exception 'Visibility-aware LIVE chat read policy missing'; end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='live_chat_messages'
      and policyname='TIKORA authorized participants send LIVE chat'
  ) then raise exception 'Visibility-aware LIVE chat insert policy missing'; end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='live_sessions'
      and policyname='TIKORA followers can read follower LIVE sessions'
  ) then raise exception 'Follower-only LIVE session visibility policy missing'; end if;
end;
$live_chat_policies$;


-- Verify notification table security, trigger coverage and authenticated ownership.
do $notification_catalog$
declare
  trigger_name text;
begin
  if not (select relrowsecurity from pg_class where oid='public.notifications'::regclass)
    or not (select relrowsecurity from pg_class where oid='public.notification_preferences'::regclass) then
    raise exception 'Notification RLS is not enabled';
  end if;
  if has_table_privilege('authenticated','public.notifications','INSERT')
    or has_column_privilege('authenticated','public.notifications','payload','UPDATE') then
    raise exception 'Clients have unsafe notification write privileges';
  end if;
  if not has_table_privilege('authenticated','public.notifications','SELECT')
    or not has_column_privilege('authenticated','public.notifications','read_at','UPDATE') then
    raise exception 'Notification read or read-state grants are missing';
  end if;
  foreach trigger_name in array array[
    'tikora_notify_follow_insert',
    'tikora_notify_like_insert',
    'tikora_notify_comment_insert',
    'tikora_notify_message_insert',
    'tikora_notify_cohost_invitation_insert',
    'tikora_notify_live_started_insert'
  ] loop
    if not exists (select 1 from pg_trigger where tgname=trigger_name and not tgisinternal) then
      raise exception 'Notification event trigger missing: %', trigger_name;
    end if;
  end loop;
end;
$notification_catalog$;


-- Verify saved-post privacy and least-privilege grants.
do $bookmark_catalog$
begin
  if not (select relrowsecurity from pg_class where oid='public.post_bookmarks'::regclass) then
    raise exception 'Saved post RLS is not enabled';
  end if;
  if not has_table_privilege('authenticated','public.post_bookmarks','SELECT')
    or not has_table_privilege('authenticated','public.post_bookmarks','INSERT')
    or not has_table_privilege('authenticated','public.post_bookmarks','DELETE') then
    raise exception 'Saved post client grants are missing';
  end if;
  if has_table_privilege('anon','public.post_bookmarks','SELECT')
    or has_table_privilege('authenticated','public.post_bookmarks','UPDATE') then
    raise exception 'Saved post grants are too broad';
  end if;
end;
$bookmark_catalog$;

select 'TIKORA database migration checks passed' as result;


-- Exercise RLS as a real authenticated role, not only catalog metadata.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000a1', 'tikora-rls-a@example.test', '{}'::jsonb),
  ('00000000-0000-4000-8000-0000000000b2', 'tikora-rls-b@example.test', '{}'::jsonb),
  ('00000000-0000-4000-8000-0000000000c4', 'tikora-rls-c@example.test', '{}'::jsonb),
  ('00000000-0000-4000-8000-0000000000d5', 'tikora-rls-d@example.test', '{}'::jsonb);
insert into public.posts (id, author_id, content, visibility)
values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000b2', 'blocked creator post', 'public');
insert into public.user_blocks (blocker_id, blocked_id)
values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);

do $rls$
declare
  blocked_profile_count integer;
  own_profile_count integer;
  blocked_post_count integer;
  blocked_comment_rejected boolean := false;
  foreign_media_rejected boolean := false;
begin
  select count(*) into blocked_profile_count
    from public.profiles where id='00000000-0000-4000-8000-0000000000b2';
  if blocked_profile_count <> 0 then
    raise exception 'blocked profile is still visible to the blocked account';
  end if;

  select count(*) into own_profile_count
    from public.profiles where id='00000000-0000-4000-8000-0000000000a1';
  if own_profile_count <> 1 then
    raise exception 'account cannot read its own profile';
  end if;

  select count(*) into blocked_post_count
    from public.posts where author_id='00000000-0000-4000-8000-0000000000b2';
  if blocked_post_count <> 0 then
    raise exception 'blocked creator post is still visible';
  end if;

  begin
    insert into public.post_comments (post_id, author_id, content)
    values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a1', 'should be rejected');
    raise exception using errcode='P0001', message='blocked comment unexpectedly succeeded';
  exception when insufficient_privilege then
    blocked_comment_rejected := true;
  end;
  if not blocked_comment_rejected then
    raise exception 'blocked comment was not rejected';
  end if;

  insert into storage.objects (bucket_id, name)
  values ('tikora-media', '00000000-0000-4000-8000-0000000000a1/allowed.jpg');

  begin
    insert into storage.objects (bucket_id, name)
    values ('tikora-media', '00000000-0000-4000-8000-0000000000b2/forbidden.jpg');
    raise exception using errcode='P0001', message='cross-account media upload unexpectedly succeeded';
  exception when insufficient_privilege then
    foreign_media_rejected := true;
  end;
  if not foreign_media_rejected then
    raise exception 'cross-account media upload was not rejected';
  end if;
end;
$rls$;

reset role;

-- A banned account must not publish a post or upload a new media object.
update public.profiles
set account_status='banned'
where id='00000000-0000-4000-8000-0000000000b2';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);

do $ban$
declare
  post_rejected boolean := false;
  media_rejected boolean := false;
begin
  begin
    insert into public.posts (author_id, content, visibility)
    values ('00000000-0000-4000-8000-0000000000b2', 'banned post', 'public');
    raise exception using errcode='P0001', message='banned post unexpectedly succeeded';
  exception when insufficient_privilege then
    post_rejected := true;
  end;
  if not post_rejected then
    raise exception 'banned account post was not rejected';
  end if;

  begin
    insert into storage.objects (bucket_id, name)
    values ('tikora-media', '00000000-0000-4000-8000-0000000000b2/banned-upload.jpg');
    raise exception using errcode='P0001', message='banned media upload unexpectedly succeeded';
  exception when insufficient_privilege then
    media_rejected := true;
  end;
  if not media_rejected then
    raise exception 'banned account media upload was not rejected';
  end if;
end;
$ban$;


reset role;

-- Exercise 2v2 team enforcement using the host's authenticated JWT.
update public.profiles set account_status='active' where id='00000000-0000-4000-8000-0000000000b2';
delete from public.user_blocks where blocker_id='00000000-0000-4000-8000-0000000000b2' and blocked_id='00000000-0000-4000-8000-0000000000a1';
insert into public.live_sessions (
  id, host_user_id, room_name, title, status, visibility, allow_cohost, max_cohosts, cohost_layout
) values (
  '00000000-0000-4000-8000-0000000000e6',
  '00000000-0000-4000-8000-0000000000a1',
  'tikora-ci-cohost-room',
  'Co-host team test',
  'live',
  'public',
  true,
  3,
  'grid_4'
);
insert into public.live_participants (session_id, user_id, role, status)
values
  ('00000000-0000-4000-8000-0000000000e6', '00000000-0000-4000-8000-0000000000b2', 'cohost', 'active'),
  ('00000000-0000-4000-8000-0000000000e6', '00000000-0000-4000-8000-0000000000c4', 'cohost', 'active'),
  ('00000000-0000-4000-8000-0000000000e6', '00000000-0000-4000-8000-0000000000d5', 'cohost', 'active');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);

do $cohost_runtime$
declare
  invalid_layout_rejected boolean := false;
  non_host_assignment_rejected boolean := false;
begin
  begin
    perform public.tikora_set_live_cohost_layout(
      '00000000-0000-4000-8000-0000000000e6', 'versus_2v2'
    );
  exception when raise_exception then
    invalid_layout_rejected := true;
  end;
  if not invalid_layout_rejected then
    raise exception '2v2 layout accepted without team assignments';
  end if;

  perform public.tikora_assign_live_cohost_team(
    '00000000-0000-4000-8000-0000000000e6',
    '00000000-0000-4000-8000-0000000000b2',
    'team_a'
  );
  perform public.tikora_assign_live_cohost_team(
    '00000000-0000-4000-8000-0000000000e6',
    '00000000-0000-4000-8000-0000000000c4',
    'team_b'
  );
  perform public.tikora_assign_live_cohost_team(
    '00000000-0000-4000-8000-0000000000e6',
    '00000000-0000-4000-8000-0000000000d5',
    'team_b'
  );
  perform public.tikora_set_live_cohost_layout(
    '00000000-0000-4000-8000-0000000000e6', 'versus_2v2'
  );

end;
$cohost_runtime$;

reset role;
do $cohost_persisted$
declare
  saved_layout text;
  unassigned_count integer;
begin
  select cohost_layout into saved_layout from public.live_sessions
  where id='00000000-0000-4000-8000-0000000000e6';
  if saved_layout <> 'versus_2v2' then
    raise exception 'Valid 2v2 team assignment did not persist the layout';
  end if;
  select count(*) into unassigned_count
  from public.live_participants
  where session_id='00000000-0000-4000-8000-0000000000e6'
    and role='cohost' and status='active' and team_side is null;
  if unassigned_count <> 0 then
    raise exception 'An active co-host has no team assignment in a valid 2v2 layout';
  end if;
end;
$cohost_persisted$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);
do $cohost_non_host$
declare
  rejected boolean := false;
begin
  begin
    perform public.tikora_assign_live_cohost_team(
      '00000000-0000-4000-8000-0000000000e6',
      '00000000-0000-4000-8000-0000000000c4',
      'team_a'
    );
  exception when raise_exception then
    rejected := true;
  end;
  if not rejected then raise exception 'Non-host changed co-host team assignment'; end if;
end;
$cohost_non_host$;


reset role;

-- Follow triggers create notifications; recipients can only read and mark their own.
insert into public.follows (follower_id, following_id)
values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);

do $notification_runtime$
declare
  own_count integer;
  foreign_count integer;
  insert_rejected boolean := false;
begin
  select count(*) into own_count from public.notifications
  where recipient_user_id='00000000-0000-4000-8000-0000000000b2';
  if own_count <> 1 then raise exception 'Follow notification was not delivered to recipient'; end if;

  select count(*) into foreign_count from public.notifications
  where recipient_user_id='00000000-0000-4000-8000-0000000000a1';
  if foreign_count <> 0 then raise exception 'User can read another account notifications'; end if;

  update public.notifications set read_at=now()
  where recipient_user_id='00000000-0000-4000-8000-0000000000b2' and read_at is null;
  if not found then raise exception 'Recipient could not mark own notification read'; end if;

  begin
    insert into public.notifications (recipient_user_id, actor_user_id, notification_type)
    values (
      '00000000-0000-4000-8000-0000000000b2',
      '00000000-0000-4000-8000-0000000000a1',
      'follow'
    );
  exception when insufficient_privilege then
    insert_rejected := true;
  end;
  if not insert_rejected then raise exception 'Client can forge notification rows'; end if;
end;
$notification_runtime$;


reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);

do $bookmark_runtime$
declare
  saved_count integer;
begin
  insert into public.post_bookmarks (post_id, user_id)
  values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a1');

  select count(*) into saved_count from public.post_bookmarks
  where user_id='00000000-0000-4000-8000-0000000000a1';
  if saved_count <> 1 then raise exception 'User cannot read their saved post'; end if;

  delete from public.post_bookmarks
  where post_id='00000000-0000-4000-8000-0000000000c3'
    and user_id='00000000-0000-4000-8000-0000000000a1';
  if not found then raise exception 'User cannot remove their saved post'; end if;
end;
$bookmark_runtime$;

reset role;
rollback;
