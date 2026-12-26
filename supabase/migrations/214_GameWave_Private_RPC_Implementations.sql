-- Keep privileged SECURITY DEFINER implementations outside the exposed public API schema.
create schema if not exists gamewave_private;
revoke all on schema gamewave_private from public, anon;
grant usage on schema gamewave_private to authenticated;

alter function public.gamewave_is_room_member(uuid) set schema gamewave_private;
alter function public.gamewave_create_room(text,text,text,integer,integer) set schema gamewave_private;
alter function public.gamewave_join_public_room(uuid,text) set schema gamewave_private;
alter function public.gamewave_create_invite(uuid,text,integer,integer) set schema gamewave_private;
alter function public.gamewave_redeem_invite(text) set schema gamewave_private;
alter function public.gamewave_start_session(uuid) set schema gamewave_private;
alter function public.gamewave_set_session_status(uuid,text) set schema gamewave_private;
alter function public.gamewave_update_member_presence(uuid,text) set schema gamewave_private;
alter function public.gamewave_leave_room(uuid) set schema gamewave_private;
alter function public.gamewave_get_my_active_room() set schema gamewave_private;

revoke all on function gamewave_private.gamewave_is_room_member(uuid) from public, anon;
revoke all on function gamewave_private.gamewave_create_room(text,text,text,integer,integer) from public, anon;
revoke all on function gamewave_private.gamewave_join_public_room(uuid,text) from public, anon;
revoke all on function gamewave_private.gamewave_create_invite(uuid,text,integer,integer) from public, anon;
revoke all on function gamewave_private.gamewave_redeem_invite(text) from public, anon;
revoke all on function gamewave_private.gamewave_start_session(uuid) from public, anon;
revoke all on function gamewave_private.gamewave_set_session_status(uuid,text) from public, anon;
revoke all on function gamewave_private.gamewave_update_member_presence(uuid,text) from public, anon;
revoke all on function gamewave_private.gamewave_leave_room(uuid) from public, anon;
revoke all on function gamewave_private.gamewave_get_my_active_room() from public, anon;

grant execute on function gamewave_private.gamewave_is_room_member(uuid) to authenticated;
grant execute on function gamewave_private.gamewave_create_room(text,text,text,integer,integer) to authenticated;
grant execute on function gamewave_private.gamewave_join_public_room(uuid,text) to authenticated;
grant execute on function gamewave_private.gamewave_create_invite(uuid,text,integer,integer) to authenticated;
grant execute on function gamewave_private.gamewave_redeem_invite(text) to authenticated;
grant execute on function gamewave_private.gamewave_start_session(uuid) to authenticated;
grant execute on function gamewave_private.gamewave_set_session_status(uuid,text) to authenticated;
grant execute on function gamewave_private.gamewave_update_member_presence(uuid,text) to authenticated;
grant execute on function gamewave_private.gamewave_leave_room(uuid) to authenticated;
grant execute on function gamewave_private.gamewave_get_my_active_room() to authenticated;

create or replace function public.gamewave_is_room_member(p_room_id uuid)
returns boolean language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_is_room_member(p_room_id); $$;

create or replace function public.gamewave_create_room(
  p_name text, p_game_key text, p_visibility text default 'private',
  p_max_players integer default 4, p_spectator_limit integer default 20
)
returns uuid language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_create_room(p_name,p_game_key,p_visibility,p_max_players,p_spectator_limit); $$;

create or replace function public.gamewave_join_public_room(p_room_id uuid, p_role text default 'player')
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_join_public_room(p_room_id,p_role); $$;

create or replace function public.gamewave_create_invite(
  p_room_id uuid, p_role text default 'player',
  p_expires_in_seconds integer default 3600, p_max_uses integer default 1
)
returns text language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_create_invite(p_room_id,p_role,p_expires_in_seconds,p_max_uses); $$;

create or replace function public.gamewave_redeem_invite(p_token text)
returns uuid language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_redeem_invite(p_token); $$;

create or replace function public.gamewave_start_session(p_room_id uuid)
returns uuid language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_start_session(p_room_id); $$;

create or replace function public.gamewave_set_session_status(p_session_id uuid,p_status text)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_set_session_status(p_session_id,p_status); $$;

create or replace function public.gamewave_update_member_presence(p_room_id uuid,p_state text)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_update_member_presence(p_room_id,p_state); $$;

create or replace function public.gamewave_leave_room(p_room_id uuid)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_leave_room(p_room_id); $$;

create or replace function public.gamewave_get_my_active_room()
returns jsonb language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_get_my_active_room(); $$;

revoke all on function public.gamewave_is_room_member(uuid) from public, anon;
revoke all on function public.gamewave_create_room(text,text,text,integer,integer) from public, anon;
revoke all on function public.gamewave_join_public_room(uuid,text) from public, anon;
revoke all on function public.gamewave_create_invite(uuid,text,integer,integer) from public, anon;
revoke all on function public.gamewave_redeem_invite(text) from public, anon;
revoke all on function public.gamewave_start_session(uuid) from public, anon;
revoke all on function public.gamewave_set_session_status(uuid,text) from public, anon;
revoke all on function public.gamewave_update_member_presence(uuid,text) from public, anon;
revoke all on function public.gamewave_leave_room(uuid) from public, anon;
revoke all on function public.gamewave_get_my_active_room() from public, anon;

grant execute on function public.gamewave_is_room_member(uuid) to authenticated;
grant execute on function public.gamewave_create_room(text,text,text,integer,integer) to authenticated;
grant execute on function public.gamewave_join_public_room(uuid,text) to authenticated;
grant execute on function public.gamewave_create_invite(uuid,text,integer,integer) to authenticated;
grant execute on function public.gamewave_redeem_invite(text) to authenticated;
grant execute on function public.gamewave_start_session(uuid) to authenticated;
grant execute on function public.gamewave_set_session_status(uuid,text) to authenticated;
grant execute on function public.gamewave_update_member_presence(uuid,text) to authenticated;
grant execute on function public.gamewave_leave_room(uuid) to authenticated;
grant execute on function public.gamewave_get_my_active_room() to authenticated;

-- Rebind policies to the safe invoker wrapper after moving the helper implementation.
drop policy if exists gamewave_rooms_select_members_or_public on public.gamewave_rooms;
create policy gamewave_rooms_select_members_or_public on public.gamewave_rooms
  for select to authenticated using (
    visibility = 'public'
    or host_user_id = (select auth.uid())
    or public.gamewave_is_room_member(id)
  );
drop policy if exists gamewave_room_members_select_room_members on public.gamewave_room_members;
create policy gamewave_room_members_select_room_members on public.gamewave_room_members
  for select to authenticated using (
    user_id = (select auth.uid())
    or public.gamewave_is_room_member(room_id)
  );
drop policy if exists gamewave_sessions_select_room_members on public.gamewave_sessions;
create policy gamewave_sessions_select_room_members on public.gamewave_sessions
  for select to authenticated using (public.gamewave_is_room_member(room_id));
