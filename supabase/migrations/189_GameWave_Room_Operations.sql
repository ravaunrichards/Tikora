-- Trusted room operations and non-recursive membership policies for GameWave.
create or replace function public.gamewave_is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, extensions, auth, pg_temp
as $$
  select exists (
    select 1 from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = auth.uid()
  );
$$;

revoke all on function public.gamewave_is_room_member(uuid) from public;
grant execute on function public.gamewave_is_room_member(uuid) to authenticated;

drop policy if exists gamewave_rooms_select_members_or_public on public.gamewave_rooms;
create policy gamewave_rooms_select_members_or_public on public.gamewave_rooms
  for select to authenticated using (
    visibility = 'public'
    or host_user_id = auth.uid()
    or public.gamewave_is_room_member(id)
  );

drop policy if exists gamewave_room_members_select_room_members on public.gamewave_room_members;
create policy gamewave_room_members_select_room_members on public.gamewave_room_members
  for select to authenticated using (
    user_id = auth.uid()
    or public.gamewave_is_room_member(room_id)
  );

drop policy if exists gamewave_sessions_select_room_members on public.gamewave_sessions;
create policy gamewave_sessions_select_room_members on public.gamewave_sessions
  for select to authenticated using (public.gamewave_is_room_member(room_id));

create or replace function public.gamewave_create_room(
  p_name text,
  p_game_key text,
  p_visibility text default 'private',
  p_max_players integer default 4,
  p_spectator_limit integer default 20
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, extensions, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id uuid;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_visibility not in ('private','unlisted','public') then raise exception 'invalid_visibility'; end if;
  if p_max_players < 1 or p_max_players > 32 then raise exception 'invalid_player_limit'; end if;
  if p_spectator_limit < 0 or p_spectator_limit > 200 then raise exception 'invalid_spectator_limit'; end if;

  insert into public.gamewave_rooms(host_user_id,name,game_key,visibility,max_players,spectator_limit)
  values(v_user_id,trim(p_name),trim(p_game_key),p_visibility,p_max_players,p_spectator_limit)
  returning id into v_room_id;

  insert into public.gamewave_room_members(room_id,user_id,role)
  values(v_room_id,v_user_id,'host');

  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type)
  values(v_room_id,v_user_id,'room.created');

  return v_room_id;
end;
$$;

create or replace function public.gamewave_join_public_room(p_room_id uuid, p_role text default 'player')
returns void
language plpgsql
security definer
set search_path = pg_catalog, extensions, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.gamewave_rooms%rowtype;
  v_count integer;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_role not in ('player','spectator') then raise exception 'invalid_role'; end if;
  select * into v_room from public.gamewave_rooms where id = p_room_id for update;
  if not found or v_room.visibility <> 'public' or v_room.status <> 'open' then raise exception 'room_not_joinable'; end if;
  if exists(select 1 from public.gamewave_room_members where room_id=p_room_id and user_id=v_user_id) then return; end if;

  if p_role = 'player' then
    select count(*) into v_count from public.gamewave_room_members where room_id=p_room_id and role in ('host','player');
    if v_count >= v_room.max_players then raise exception 'room_full'; end if;
  else
    select count(*) into v_count from public.gamewave_room_members where room_id=p_room_id and role='spectator';
    if v_count >= v_room.spectator_limit then raise exception 'spectator_limit_reached'; end if;
  end if;

  insert into public.gamewave_room_members(room_id,user_id,role) values(p_room_id,v_user_id,p_role);
  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type,details)
  values(p_room_id,v_user_id,'room.member_joined',jsonb_build_object('role',p_role));
end;
$$;

create or replace function public.gamewave_create_invite(
  p_room_id uuid,
  p_role text default 'player',
  p_expires_in_seconds integer default 3600,
  p_max_uses integer default 1
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, extensions, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_token text := encode(gen_random_bytes(32),'hex');
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_role not in ('player','spectator') then raise exception 'invalid_role'; end if;
  if p_expires_in_seconds < 60 or p_expires_in_seconds > 604800 then raise exception 'invalid_expiry'; end if;
  if p_max_uses < 1 or p_max_uses > 100 then raise exception 'invalid_use_limit'; end if;
  if not exists (
    select 1 from public.gamewave_room_members
    where room_id=p_room_id and user_id=v_user_id and role='host'
  ) then raise exception 'host_permission_required' using errcode = '42501'; end if;

  insert into public.gamewave_invites(room_id,created_by,token_hash,role,expires_at,max_uses)
  values(p_room_id,v_user_id,encode(digest(v_token,'sha256'),'hex'),p_role,
    now() + make_interval(secs => p_expires_in_seconds),p_max_uses);
  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type,details)
  values(p_room_id,v_user_id,'room.invite_created',jsonb_build_object('role',p_role,'max_uses',p_max_uses));
  return v_token;
end;
$$;

create or replace function public.gamewave_redeem_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, extensions, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id uuid;
  v_role text;
  v_room public.gamewave_rooms%rowtype;
  v_count integer;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_token is null or length(p_token) < 32 or length(p_token) > 128 then raise exception 'invalid_invite'; end if;

  update public.gamewave_invites
  set uses = uses + 1
  where token_hash=encode(digest(p_token,'sha256'),'hex')
    and revoked_at is null and expires_at > now() and uses < max_uses
    and not exists (select 1 from public.gamewave_room_members m where m.room_id=gamewave_invites.room_id and m.user_id=v_user_id)
  returning room_id,role into v_room_id,v_role;
  if v_room_id is null then raise exception 'invite_invalid_expired_or_exhausted'; end if;

  select * into v_room from public.gamewave_rooms where id=v_room_id for update;
  if not found or v_room.status <> 'open' then raise exception 'room_not_joinable'; end if;
  if v_role = 'player' then
    select count(*) into v_count from public.gamewave_room_members where room_id=v_room_id and role in ('host','player');
    if v_count >= v_room.max_players then raise exception 'room_full'; end if;
  else
    select count(*) into v_count from public.gamewave_room_members where room_id=v_room_id and role='spectator';
    if v_count >= v_room.spectator_limit then raise exception 'spectator_limit_reached'; end if;
  end if;

  insert into public.gamewave_room_members(room_id,user_id,role)
  values(v_room_id,v_user_id,v_role)
  on conflict(room_id,user_id) do nothing;
  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type,details)
  values(v_room_id,v_user_id,'room.invite_redeemed',jsonb_build_object('role',v_role));
  return v_room_id;
end;
$$;

create or replace function public.gamewave_start_session(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, extensions, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.gamewave_rooms%rowtype;
  v_session_id uuid;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select * into v_room from public.gamewave_rooms where id=p_room_id for update;
  if not found or v_room.status <> 'open' then raise exception 'room_not_startable'; end if;
  if v_room.host_user_id <> v_user_id then raise exception 'host_permission_required' using errcode = '42501'; end if;

  insert into public.gamewave_sessions(room_id,game_key,host_user_id,status)
  values(p_room_id,v_room.game_key,v_user_id,'running')
  returning id into v_session_id;
  update public.gamewave_rooms set status='playing',updated_at=now() where id=p_room_id;
  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type,details)
  values(p_room_id,v_user_id,'session.started',jsonb_build_object('session_id',v_session_id));
  return v_session_id;
end;
$$;

revoke all on function public.gamewave_create_room(text,text,text,integer,integer) from public;
revoke all on function public.gamewave_join_public_room(uuid,text) from public;
revoke all on function public.gamewave_create_invite(uuid,text,integer,integer) from public;
revoke all on function public.gamewave_redeem_invite(text) from public;
revoke all on function public.gamewave_start_session(uuid) from public;
grant execute on function public.gamewave_create_room(text,text,text,integer,integer) to authenticated;
grant execute on function public.gamewave_join_public_room(uuid,text) to authenticated;
grant execute on function public.gamewave_create_invite(uuid,text,integer,integer) to authenticated;
grant execute on function public.gamewave_redeem_invite(text) to authenticated;
grant execute on function public.gamewave_start_session(uuid) to authenticated;
