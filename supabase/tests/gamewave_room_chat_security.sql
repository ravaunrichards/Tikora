begin;
select plan(31);

select ok(to_regclass('public.gamewave_room_chat_messages') is not null, 'GameWave room chat table exists');
select ok(exists (
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'gamewave_room_media_permissions'
    and column_name = 'allow_chat'
    and is_nullable = 'NO'
), 'Per-participant chat permission is stored on the existing GameWave media grant row');
select ok((select relrowsecurity from pg_class where oid = 'public.gamewave_room_chat_messages'::regclass),
  'Room chat RLS is enabled');
select ok(has_table_privilege('authenticated', 'public.gamewave_room_chat_messages', 'SELECT'),
  'Authenticated room members can read room chat through RLS');
select ok(not has_table_privilege('authenticated', 'public.gamewave_room_chat_messages', 'INSERT'),
  'Authenticated clients cannot insert chat messages directly');
select ok(not has_table_privilege('authenticated', 'public.gamewave_room_chat_messages', 'UPDATE'),
  'Authenticated clients cannot modify chat messages directly');
select ok(not has_table_privilege('authenticated', 'public.gamewave_room_chat_messages', 'DELETE'),
  'Authenticated clients cannot delete chat messages directly');
select ok(not has_table_privilege('anon', 'public.gamewave_room_chat_messages', 'SELECT'),
  'Anonymous clients cannot read room chat');
select ok(has_function_privilege('authenticated', 'public.gamewave_send_room_chat_message(uuid,text)', 'EXECUTE'),
  'Authenticated members can send chat through the guarded RPC');
select ok(not has_function_privilege('anon', 'public.gamewave_send_room_chat_message(uuid,text)', 'EXECUTE'),
  'Anonymous users cannot send GameWave chat');
select ok(has_function_privilege('authenticated', 'public.gamewave_set_room_chat_permission(uuid,uuid,boolean)', 'EXECUTE'),
  'Authenticated hosts can manage per-member chat permission through the guarded RPC');
select ok(not has_function_privilege('anon', 'public.gamewave_set_room_chat_permission(uuid,uuid,boolean)', 'EXECUTE'),
  'Anonymous users cannot change room chat permissions');
select ok(has_function_privilege('authenticated', 'public.gamewave_moderate_room_chat_message(uuid,uuid)', 'EXECUTE'),
  'Authenticated hosts can moderate chat through the guarded RPC');
select ok(not has_function_privilege('anon', 'public.gamewave_moderate_room_chat_message(uuid,uuid)', 'EXECUTE'),
  'Anonymous users cannot moderate room chat');
select ok((select prosecdef from pg_proc where oid = 'gamewave_private.gamewave_send_room_chat_message(uuid,text)'::regprocedure),
  'Chat send function is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid = 'gamewave_private.gamewave_set_room_chat_permission(uuid,uuid,boolean)'::regprocedure),
  'Chat permission function is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid = 'gamewave_private.gamewave_moderate_room_chat_message(uuid,uuid)'::regprocedure),
  'Chat moderation function is SECURITY DEFINER');
select ok(exists (
  select 1 from pg_publication_tables
  where pubname = 'supabase_realtime'
    and schemaname = 'public'
    and tablename = 'gamewave_room_chat_messages'
), 'Room chat is included in Supabase realtime publication');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('b6eab9c1-847d-40bd-9c23-000000000001', 'authenticated', 'authenticated',
   'gamewave-chat-host@test.invalid', '', now(), '{}'::jsonb,
   '{"display_name":"Chat Host"}'::jsonb, now(), now()),
  ('b6eab9c1-847d-40bd-9c23-000000000002', 'authenticated', 'authenticated',
   'gamewave-chat-player@test.invalid', '', now(), '{}'::jsonb,
   '{"display_name":"Chat Player"}'::jsonb, now(), now()),
  ('b6eab9c1-847d-40bd-9c23-000000000003', 'authenticated', 'authenticated',
   'gamewave-chat-outsider@test.invalid', '', now(), '{}'::jsonb,
   '{"display_name":"Chat Outsider"}'::jsonb, now(), now())
on conflict (id) do nothing;

insert into public.gamewave_rooms (id, host_user_id, name, game_key, status)
values ('b6eab9c1-847d-40bd-9c23-000000000010',
        'b6eab9c1-847d-40bd-9c23-000000000001',
        'Chat Security Test', 'neon-drift', 'open')
on conflict (id) do nothing;

insert into public.gamewave_room_members (room_id, user_id, role, state)
values
  ('b6eab9c1-847d-40bd-9c23-000000000010','b6eab9c1-847d-40bd-9c23-000000000001','host','connected'),
  ('b6eab9c1-847d-40bd-9c23-000000000010','b6eab9c1-847d-40bd-9c23-000000000002','player','connected')
on conflict (room_id,user_id) do update set role=excluded.role,state=excluded.state;

set local role authenticated;
set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000001';

select ok((select count(*) from public.gamewave_send_room_chat_message(
  'b6eab9c1-847d-40bd-9c23-000000000010','Host message'
)) = 1, 'A connected host can send a room chat message');
select is((select count(*)::integer from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
    and sender_display_name = 'Chat Host'), 1, 'Host reads the message they sent');

select ok(public.gamewave_set_room_chat_permission(
  'b6eab9c1-847d-40bd-9c23-000000000010',
  'b6eab9c1-847d-40bd-9c23-000000000002',
  false
) is null, 'Host can disable chat for an individual player');

set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000002';
select throws_ok(
  $$select * from public.gamewave_send_room_chat_message('b6eab9c1-847d-40bd-9c23-000000000010','Muted message')$$,
  '42501',
  'room_chat_permission_denied',
  'A player whose chat access was revoked cannot send messages'
);
select ok((select count(*)::integer from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
    and sender_display_name = 'Chat Host') = 1,
  'The player can read room history while the host has not removed access to the room');

set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000001';
select ok(public.gamewave_set_room_chat_permission(
  'b6eab9c1-847d-40bd-9c23-000000000010',
  'b6eab9c1-847d-40bd-9c23-000000000002',
  true
) is null, 'Host can restore a muted player chat permission');

set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000002';
select ok((select count(*) from public.gamewave_send_room_chat_message(
  'b6eab9c1-847d-40bd-9c23-000000000010','Player message'
)) = 1, 'Player can send after the host restores chat permission');
select is((select count(*)::integer from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
    and sender_display_name = 'Chat Player'), 1, 'Player sees their own message in room history');

set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000001';
select ok(public.gamewave_moderate_room_chat_message(
  'b6eab9c1-847d-40bd-9c23-000000000010',
  (select id from public.gamewave_room_chat_messages
   where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
     and sender_display_name = 'Chat Player'
   order by created_at desc limit 1)
) is null, 'Host can remove a participant message');
select is((select count(*)::integer from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
    and sender_display_name = 'Chat Player' and moderated_at is null), 0,
  'Moderated message is hidden from active room history');
select is((select count(*)::integer from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
    and sender_display_name = 'Chat Player' and moderated_at is not null
    and moderated_by = 'b6eab9c1-847d-40bd-9c23-000000000001'), 1,
  'Moderation is retained as an attributable soft-delete for realtime subscribers');
set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000002';
select is((select body from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'
    and sender_display_name = 'Chat Player' and moderated_at is not null
  limit 1), '[message removed by host]',
  'Room subscribers receive a redacted moderated row for realtime synchronization');

set local request.jwt.claim.sub = 'b6eab9c1-847d-40bd-9c23-000000000003';
select is((select count(*)::integer from public.gamewave_room_chat_messages
  where room_id = 'b6eab9c1-847d-40bd-9c23-000000000010'), 0,
  'A non-member cannot read another GameWave room chat');

select * from finish();
rollback;
