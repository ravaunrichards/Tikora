-- TIKORA global migration 203: GameWave feature backend consolidation.
-- One shared Supabase project. GameWave tables and RPCs are namespaced.
-- Source bodies are imported in their original applied order from GameWave's
-- 18-migration history. Existing TIKORA data and unrelated tables are untouched.
-- Match Power-Ups are intentionally not part of GameWave.

-- Imported from GameWave source migration: 001_gamewave_standalone_core.sql
-- GameWave standalone core schema.
-- Integrated into the shared TIKORA Supabase project; never apply to a separate GameWave project.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.gamewave_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  avatar_url text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gamewave_profile_name_length check (char_length(display_name) between 1 and 40)
);

create table if not exists public.gamewave_rooms (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid not null references auth.users(id) on delete restrict,
  name text not null,
  visibility text not null default 'private' check (visibility in ('private','unlisted','public')),
  status text not null default 'open' check (status in ('open','playing','closed')),
  max_players integer not null default 4 check (max_players between 1 and 32),
  spectator_limit integer not null default 20 check (spectator_limit between 0 and 200),
  game_key text not null,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  constraint gamewave_room_name_length check (char_length(name) between 1 and 80),
  constraint gamewave_game_key_length check (char_length(game_key) between 1 and 80)
);

create table if not exists public.gamewave_room_members (
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('host','player','spectator')),
  state text not null default 'connected' check (state in ('connected','reconnecting','disconnected')),
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.gamewave_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  role text not null default 'player' check (role in ('player','spectator')),
  expires_at timestamptz not null,
  max_uses integer not null default 1 check (max_uses between 1 and 100),
  uses integer not null default 0 check (uses >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.gamewave_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  game_key text not null,
  status text not null default 'created' check (status in ('created','running','paused','finished','aborted')),
  host_user_id uuid not null references auth.users(id) on delete restrict,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists gamewave_one_active_session_per_room
  on public.gamewave_sessions(room_id)
  where status in ('created','running','paused');

create table if not exists public.gamewave_state_snapshots (
  id bigserial primary key,
  session_id uuid not null references public.gamewave_sessions(id) on delete cascade,
  sequence bigint not null,
  state jsonb not null,
  created_at timestamptz not null default now(),
  unique(session_id, sequence)
);

create table if not exists public.gamewave_audit_events (
  id bigserial primary key,
  room_id uuid references public.gamewave_rooms(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists gamewave_rooms_discovery_idx
  on public.gamewave_rooms(visibility, status, created_at desc);
create index if not exists gamewave_room_members_user_idx
  on public.gamewave_room_members(user_id, joined_at desc);
create index if not exists gamewave_invites_room_expiry_idx
  on public.gamewave_invites(room_id, expires_at);
create index if not exists gamewave_sessions_room_idx
  on public.gamewave_sessions(room_id, created_at desc);
create index if not exists gamewave_state_snapshots_session_idx
  on public.gamewave_state_snapshots(session_id, sequence desc);

alter table public.gamewave_profiles enable row level security;
alter table public.gamewave_rooms enable row level security;
alter table public.gamewave_room_members enable row level security;
alter table public.gamewave_invites enable row level security;
alter table public.gamewave_sessions enable row level security;
alter table public.gamewave_state_snapshots enable row level security;
alter table public.gamewave_audit_events enable row level security;

drop policy if exists gamewave_profiles_select_self on public.gamewave_profiles;
create policy gamewave_profiles_select_self on public.gamewave_profiles
  for select to authenticated using (user_id = auth.uid());
drop policy if exists gamewave_profiles_insert_self on public.gamewave_profiles;
create policy gamewave_profiles_insert_self on public.gamewave_profiles
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists gamewave_profiles_update_self on public.gamewave_profiles;
create policy gamewave_profiles_update_self on public.gamewave_profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists gamewave_rooms_select_members_or_public on public.gamewave_rooms;
create policy gamewave_rooms_select_members_or_public on public.gamewave_rooms
  for select to authenticated using (
    visibility = 'public'
    or host_user_id = auth.uid()
    or exists (
      select 1 from public.gamewave_room_members m
      where m.room_id = id and m.user_id = auth.uid()
    )
  );

drop policy if exists gamewave_room_members_select_room_members on public.gamewave_room_members;
create policy gamewave_room_members_select_room_members on public.gamewave_room_members
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.gamewave_room_members own
      where own.room_id = gamewave_room_members.room_id and own.user_id = auth.uid()
    )
  );

-- Membership, invite redemption, room lifecycle and authoritative game state mutations
-- are intentionally reserved for validated server functions/service-role code.
-- No client INSERT/UPDATE/DELETE policies are created for rooms, memberships,
-- invites, sessions, snapshots or audit events.


-- Imported from GameWave source migration: 002_gamewave_room_operations.sql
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


-- Imported from GameWave source migration: 003_gamewave_session_lifecycle.sql
create or replace function public.gamewave_set_session_status(p_session_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.gamewave_sessions%rowtype;
  v_room public.gamewave_rooms%rowtype;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_status not in ('running','paused','finished','aborted') then raise exception 'invalid_session_status'; end if;

  select * into v_session from public.gamewave_sessions where id=p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_session.host_user_id <> v_user_id then raise exception 'host_permission_required' using errcode = '42501'; end if;

  if not (
    (v_session.status = 'created' and p_status = 'running')
    or (v_session.status = 'running' and p_status in ('paused','finished','aborted'))
    or (v_session.status = 'paused' and p_status in ('running','finished','aborted'))
  ) then raise exception 'invalid_session_transition'; end if;

  update public.gamewave_sessions
  set status=p_status,
      started_at=case when p_status='running' and started_at is null then now() else started_at end,
      ended_at=case when p_status in ('finished','aborted') then now() else ended_at end
  where id=p_session_id;

  if p_status in ('finished','aborted') then
    update public.gamewave_rooms set status='open',updated_at=now() where id=v_session.room_id and status='playing';
  end if;

  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type,details)
  values(v_session.room_id,v_user_id,'session.status_changed',
    jsonb_build_object('session_id',p_session_id,'status',p_status));
end;
$$;

create or replace function public.gamewave_update_member_presence(p_room_id uuid, p_state text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_state not in ('connected','reconnecting','disconnected') then raise exception 'invalid_presence_state'; end if;
  update public.gamewave_room_members
  set state=p_state,last_seen_at=now()
  where room_id=p_room_id and user_id=v_user_id;
  if not found then raise exception 'room_membership_required'; end if;
end;
$$;

create or replace function public.gamewave_leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.gamewave_rooms%rowtype;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select * into v_room from public.gamewave_rooms where id=p_room_id for update;
  if not found then return; end if;

  if v_room.host_user_id = v_user_id then
    update public.gamewave_rooms set status='closed',closed_at=now(),updated_at=now() where id=p_room_id;
    update public.gamewave_sessions set status='aborted',ended_at=now()
      where room_id=p_room_id and status in ('created','running','paused');
    delete from public.gamewave_room_members where room_id=p_room_id;
    insert into public.gamewave_audit_events(room_id,actor_user_id,event_type)
      values(p_room_id,v_user_id,'room.closed_by_host');
  else
    delete from public.gamewave_room_members where room_id=p_room_id and user_id=v_user_id;
    insert into public.gamewave_audit_events(room_id,actor_user_id,event_type)
      values(p_room_id,v_user_id,'room.member_left');
  end if;
end;
$$;

revoke all on function public.gamewave_set_session_status(uuid,text) from public;
revoke all on function public.gamewave_update_member_presence(uuid,text) from public;
revoke all on function public.gamewave_leave_room(uuid) from public;
grant execute on function public.gamewave_set_session_status(uuid,text) to authenticated;
grant execute on function public.gamewave_update_member_presence(uuid,text) to authenticated;
grant execute on function public.gamewave_leave_room(uuid) to authenticated;


-- Imported from GameWave source migration: 004_gamewave_atomic_state_writes.sql
-- Serialize host snapshot writes so concurrent requests cannot race the sequence check.
-- The RPC is callable only by the Edge Function's service-role client.
create or replace function public.gamewave_write_snapshot(
  p_session_id uuid,
  p_actor_user_id uuid,
  p_sequence bigint,
  p_state jsonb
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_session public.gamewave_sessions%rowtype;
  v_latest_sequence bigint;
begin
  if p_actor_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_sequence is null or p_sequence < 1 then
    raise exception 'invalid_sequence' using errcode = '22023';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_session_id::text, 0));

  select * into v_session
  from public.gamewave_sessions
  where id = p_session_id
  for update;

  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if v_session.status <> 'running' then raise exception 'session_not_running' using errcode = '55000'; end if;
  if v_session.host_user_id <> p_actor_user_id then
    raise exception 'host_authority_required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.gamewave_room_members
    where room_id = v_session.room_id
      and user_id = p_actor_user_id
      and role = 'host'
  ) then
    raise exception 'room_membership_required' using errcode = '42501';
  end if;

  select max(sequence) into v_latest_sequence
  from public.gamewave_state_snapshots
  where session_id = p_session_id;

  if v_latest_sequence is not null and p_sequence <= v_latest_sequence then
    raise exception 'stale_sequence' using errcode = '23505';
  end if;

  insert into public.gamewave_state_snapshots(session_id, sequence, state)
  values (p_session_id, p_sequence, p_state);

  return p_sequence;
end;
$$;

revoke all on function public.gamewave_write_snapshot(uuid, uuid, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.gamewave_write_snapshot(uuid, uuid, bigint, jsonb) to service_role;


-- Imported from GameWave source migration: 005_gamewave_room_recovery.sql
-- Restore a signed-in user's most recent active room after reload or reconnect.
create or replace function public.gamewave_get_my_active_room()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select jsonb_build_object(
    'room_id', r.id,
    'room_name', r.name,
    'room_status', r.status,
    'role', m.role,
    'presence_state', m.state,
    'session_id', s.id,
    'session_status', s.status
  )
  into v_result
  from public.gamewave_room_members m
  join public.gamewave_rooms r on r.id = m.room_id
  left join lateral (
    select gs.id, gs.status
    from public.gamewave_sessions gs
    where gs.room_id = r.id
      and gs.status in ('created','running','paused')
    order by gs.created_at desc
    limit 1
  ) s on true
  where m.user_id = v_user_id
    and r.status <> 'closed'
  order by m.last_seen_at desc, m.joined_at desc
  limit 1;

  if v_result is not null then
    update public.gamewave_room_members
    set state = 'connected', last_seen_at = now()
    where room_id = (v_result->>'room_id')::uuid
      and user_id = v_user_id;
  end if;

  return v_result;
end;
$$;

revoke all on function public.gamewave_get_my_active_room() from public;
grant execute on function public.gamewave_get_my_active_room() to authenticated;


-- Imported from GameWave source migration: 006_gamewave_leave_membership_guard.sql
-- Require actual membership before a user can leave or close a room.
-- Replacing the function in a new migration preserves already-applied migration history.
create or replace function public.gamewave_leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.gamewave_rooms%rowtype;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select * into v_room
  from public.gamewave_rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.gamewave_room_members
    where room_id = p_room_id
      and user_id = v_user_id
  ) then
    raise exception 'room_membership_required' using errcode = '42501';
  end if;

  if v_room.host_user_id = v_user_id then
    update public.gamewave_rooms
    set status = 'closed', closed_at = now(), updated_at = now()
    where id = p_room_id;

    update public.gamewave_sessions
    set status = 'aborted', ended_at = now()
    where room_id = p_room_id
      and status in ('created','running','paused');

    delete from public.gamewave_room_members
    where room_id = p_room_id;

    insert into public.gamewave_audit_events(room_id,actor_user_id,event_type)
    values(p_room_id,v_user_id,'room.closed_by_host');
  else
    delete from public.gamewave_room_members
    where room_id = p_room_id and user_id = v_user_id;

    insert into public.gamewave_audit_events(room_id,actor_user_id,event_type)
    values(p_room_id,v_user_id,'room.member_left');
  end if;
end;
$$;

revoke all on function public.gamewave_leave_room(uuid) from public;
grant execute on function public.gamewave_leave_room(uuid) to authenticated;


-- Imported from GameWave source migration: 007_gamewave_stale_presence_expiry.sql
-- Expire persisted presence for clients that disappeared without a clean disconnect.
-- Membership is retained; only the online/reconnect indicator is updated.
create or replace function public.gamewave_get_my_active_room()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  update public.gamewave_room_members
  set state = 'disconnected'
  where state in ('connected','reconnecting')
    and last_seen_at < now() - interval '90 seconds';

  select jsonb_build_object(
    'room_id', r.id,
    'room_name', r.name,
    'room_status', r.status,
    'role', m.role,
    'presence_state', m.state,
    'session_id', s.id,
    'session_status', s.status
  )
  into v_result
  from public.gamewave_room_members m
  join public.gamewave_rooms r on r.id = m.room_id
  left join lateral (
    select gs.id, gs.status
    from public.gamewave_sessions gs
    where gs.room_id = r.id
      and gs.status in ('created','running','paused')
    order by gs.created_at desc
    limit 1
  ) s on true
  where m.user_id = v_user_id
    and r.status <> 'closed'
  order by m.last_seen_at desc, m.joined_at desc
  limit 1;

  if v_result is not null then
    update public.gamewave_room_members
    set state = 'connected', last_seen_at = now()
    where room_id = (v_result->>'room_id')::uuid
      and user_id = v_user_id;
  end if;

  return v_result;
end;
$$;

revoke all on function public.gamewave_get_my_active_room() from public;
grant execute on function public.gamewave_get_my_active_room() to authenticated;


-- Imported from GameWave source migration: 008_gamewave_room_scoped_presence_cleanup.sql
-- Scope stale-presence cleanup to the caller's most recent active room.
-- The previous implementation updated every stale membership on every recovery RPC call,
-- allowing any authenticated user to trigger an unbounded cross-room write.
create or replace function public.gamewave_get_my_active_room()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id uuid;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select r.id
  into v_room_id
  from public.gamewave_room_members m
  join public.gamewave_rooms r on r.id = m.room_id
  where m.user_id = v_user_id
    and r.status <> 'closed'
  order by m.last_seen_at desc, m.joined_at desc
  limit 1;

  if v_room_id is null then
    return null;
  end if;

  update public.gamewave_room_members
  set state = 'disconnected'
  where room_id = v_room_id
    and state in ('connected','reconnecting')
    and last_seen_at < now() - interval '90 seconds';

  select jsonb_build_object(
    'room_id', r.id,
    'room_name', r.name,
    'room_status', r.status,
    'role', m.role,
    'presence_state', m.state,
    'session_id', s.id,
    'session_status', s.status
  )
  into v_result
  from public.gamewave_room_members m
  join public.gamewave_rooms r on r.id = m.room_id
  left join lateral (
    select gs.id, gs.status
    from public.gamewave_sessions gs
    where gs.room_id = r.id
      and gs.status in ('created','running','paused')
    order by gs.created_at desc
    limit 1
  ) s on true
  where m.room_id = v_room_id
    and m.user_id = v_user_id
  limit 1;

  if v_result is not null then
    update public.gamewave_room_members
    set state = 'connected', last_seen_at = now()
    where room_id = v_room_id
      and user_id = v_user_id;
    v_result := jsonb_set(v_result, '{presence_state}', '"connected"'::jsonb, true);
  end if;

  return v_result;
end;
$$;

revoke all on function public.gamewave_get_my_active_room() from public;
grant execute on function public.gamewave_get_my_active_room() to authenticated;


-- Imported from GameWave source migration: 009_gamewave_authenticated_read_grants.sql
-- Explicitly expose only the read paths used by the authenticated GameWave client.
-- New Supabase projects no longer grant Data API table access by default.
grant usage on schema public to authenticated;
grant select on public.gamewave_rooms to authenticated;
grant select on public.gamewave_room_members to authenticated;
grant select on public.gamewave_sessions to authenticated;

-- No direct client grants are made for invites, snapshots, or audit events.
-- Their operations remain behind narrowly scoped RPCs or the service-role Edge Function.


-- Imported from GameWave source migration: 010_gamewave_rpc_permissions_and_rls_hardening.sql
-- Remove inherited/default anon execution grants from all privileged GameWave RPCs.
-- The project role defaults explicitly granted anon, so revoking PUBLIC alone was insufficient.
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
revoke all on function public.gamewave_write_snapshot(uuid,uuid,bigint,jsonb) from public, anon, authenticated;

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
grant execute on function public.gamewave_write_snapshot(uuid,uuid,bigint,jsonb) to service_role;

-- Avoid per-row auth.uid() evaluation in RLS policies.
drop policy if exists gamewave_profiles_select_self on public.gamewave_profiles;
create policy gamewave_profiles_select_self on public.gamewave_profiles
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists gamewave_profiles_insert_self on public.gamewave_profiles;
create policy gamewave_profiles_insert_self on public.gamewave_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists gamewave_profiles_update_self on public.gamewave_profiles;
create policy gamewave_profiles_update_self on public.gamewave_profiles
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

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

-- Cover remaining foreign-key lookups used by moderation, ownership and audit queries.
create index if not exists gamewave_rooms_host_user_idx on public.gamewave_rooms(host_user_id);
create index if not exists gamewave_sessions_host_user_idx on public.gamewave_sessions(host_user_id);
create index if not exists gamewave_invites_created_by_idx on public.gamewave_invites(created_by);
create index if not exists gamewave_audit_events_room_idx on public.gamewave_audit_events(room_id);
create index if not exists gamewave_audit_events_actor_idx on public.gamewave_audit_events(actor_user_id);


-- Imported from GameWave source migration: 011_gamewave_table_grants_hardening.sql
-- Strip project-level default Data API grants from every GameWave table.
-- Regrant only the authenticated read/write surface required by the browser client.
revoke all on table
  public.gamewave_profiles,
  public.gamewave_rooms,
  public.gamewave_room_members,
  public.gamewave_invites,
  public.gamewave_sessions,
  public.gamewave_state_snapshots,
  public.gamewave_audit_events
from public, anon, authenticated;

grant select, insert, update on public.gamewave_profiles to authenticated;
grant select on public.gamewave_rooms to authenticated;
grant select on public.gamewave_room_members to authenticated;
grant select on public.gamewave_sessions to authenticated;

-- Privileged tables stay inaccessible through the Data API to anon/authenticated.
-- The Edge Function uses service_role, and SECURITY DEFINER RPCs perform controlled writes.


-- Imported from GameWave source migration: 012_gamewave_private_rpc_implementations.sql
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


-- Imported from GameWave source migration: 013_gamewave_authoritative_simulation.sql
-- Atomically commit a state transition calculated by the trusted Edge Function.
-- Clients submit inputs only; they cannot choose or overwrite the authoritative state.
create or replace function public.gamewave_commit_simulation_snapshot(
  p_session_id uuid,
  p_actor_user_id uuid,
  p_expected_sequence bigint,
  p_state jsonb
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_session public.gamewave_sessions%rowtype;
  v_latest_sequence bigint;
begin
  if p_actor_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_expected_sequence is null or p_expected_sequence < 0 then
    raise exception 'invalid_expected_sequence' using errcode = '22023';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_session_id::text, 0));
  select * into v_session
  from public.gamewave_sessions
  where id = p_session_id
  for update;

  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if v_session.status <> 'running' then raise exception 'session_not_running' using errcode = '55000'; end if;
  if not exists (
    select 1 from public.gamewave_room_members
    where room_id = v_session.room_id
      and user_id = p_actor_user_id
      and role in ('host','player')
  ) then
    raise exception 'player_membership_required' using errcode = '42501';
  end if;

  select coalesce(max(sequence),0) into v_latest_sequence
  from public.gamewave_state_snapshots
  where session_id = p_session_id;

  if v_latest_sequence <> p_expected_sequence then
    raise exception 'stale_sequence' using errcode = '40001';
  end if;

  insert into public.gamewave_state_snapshots(session_id,sequence,state)
  values(p_session_id,v_latest_sequence + 1,p_state);

  return v_latest_sequence + 1;
end;
$$;

revoke all on function public.gamewave_commit_simulation_snapshot(uuid,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.gamewave_commit_simulation_snapshot(uuid,uuid,bigint,jsonb) to service_role;


-- Imported from GameWave source migration: 014_gamewave_input_rate_limits.sql
-- Per-player input rate limiting for the authoritative simulation commit path.
create table if not exists public.gamewave_input_rate_limits (
  session_id uuid not null references public.gamewave_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  event_count integer not null default 0 check (event_count >= 0),
  primary key (session_id,user_id)
);
alter table public.gamewave_input_rate_limits enable row level security;
revoke all on table public.gamewave_input_rate_limits from public, anon, authenticated;

create or replace function public.gamewave_commit_simulation_snapshot(
  p_session_id uuid,
  p_actor_user_id uuid,
  p_expected_sequence bigint,
  p_state jsonb
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, auth, pg_temp
as $$
declare
  v_session public.gamewave_sessions%rowtype;
  v_latest_sequence bigint;
  v_window_started_at timestamptz;
  v_event_count integer;
begin
  if p_actor_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_expected_sequence is null or p_expected_sequence < 0 then
    raise exception 'invalid_expected_sequence' using errcode = '22023';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_session_id::text, 0));
  select * into v_session
  from public.gamewave_sessions
  where id = p_session_id
  for update;

  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if v_session.status <> 'running' then raise exception 'session_not_running' using errcode = '55000'; end if;
  if not exists (
    select 1 from public.gamewave_room_members
    where room_id = v_session.room_id
      and user_id = p_actor_user_id
      and role in ('host','player')
  ) then
    raise exception 'player_membership_required' using errcode = '42501';
  end if;

  insert into public.gamewave_input_rate_limits(session_id,user_id,window_started_at,event_count)
  values(p_session_id,p_actor_user_id,now(),1)
  on conflict(session_id,user_id) do update
  set event_count = case
        when gamewave_input_rate_limits.window_started_at < now() - interval '1 second' then 1
        else gamewave_input_rate_limits.event_count + 1
      end,
      window_started_at = case
        when gamewave_input_rate_limits.window_started_at < now() - interval '1 second' then now()
        else gamewave_input_rate_limits.window_started_at
      end
  returning window_started_at,event_count into v_window_started_at,v_event_count;

  if v_event_count > 30 then
    raise exception 'input_rate_limited' using errcode = '54000';
  end if;

  select coalesce(max(sequence),0) into v_latest_sequence
  from public.gamewave_state_snapshots
  where session_id = p_session_id;

  if v_latest_sequence <> p_expected_sequence then
    raise exception 'stale_sequence' using errcode = '40001';
  end if;

  insert into public.gamewave_state_snapshots(session_id,sequence,state)
  values(p_session_id,v_latest_sequence + 1,p_state);

  return v_latest_sequence + 1;
end;
$$;

revoke all on function public.gamewave_commit_simulation_snapshot(uuid,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.gamewave_commit_simulation_snapshot(uuid,uuid,bigint,jsonb) to service_role;


-- Imported from GameWave source migration: 015_gamewave_broadcast_sessions.sql
-- Host-owned, provider-neutral broadcast authorization sessions.
-- This records authorization intent only; it does not create a media stream or provider token.
create table if not exists public.gamewave_broadcast_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  host_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'prepared'
    check (status in ('prepared','ended','expired','failed')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint gamewave_broadcast_sessions_expiry_after_creation
    check (expires_at > created_at)
);

create unique index if not exists gamewave_broadcast_sessions_one_prepared_per_room
  on public.gamewave_broadcast_sessions(room_id)
  where status = 'prepared';
create index if not exists gamewave_broadcast_sessions_host_created
  on public.gamewave_broadcast_sessions(host_user_id, created_at desc);

alter table public.gamewave_broadcast_sessions enable row level security;
revoke all on table public.gamewave_broadcast_sessions from public, anon, authenticated;
grant select, insert, update on table public.gamewave_broadcast_sessions to service_role;

comment on table public.gamewave_broadcast_sessions is
  'Private host-owned broadcast authorization leases. Provider tokens and media payloads must never be stored here.';


-- Imported from GameWave source migration: 016_gamewave_room_moderation.sql
-- GameWave room moderation, bans, member reports and audited host actions.
-- This is a forward-only module migration. Do not rewrite the 15 applied migrations.

create table if not exists public.gamewave_room_bans (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  banned_by uuid not null references auth.users(id) on delete restrict,
  reason text not null default 'Banned by room host',
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  constraint gamewave_room_ban_reason_length check (char_length(reason) between 1 and 500),
  constraint gamewave_room_ban_expiry_check check (expires_at is null or expires_at > created_at)
);

create unique index if not exists gamewave_room_bans_active_unique
  on public.gamewave_room_bans(room_id, user_id)
  where revoked_at is null;
create index if not exists gamewave_room_bans_active_lookup
  on public.gamewave_room_bans(room_id, user_id, expires_at)
  where revoked_at is null;

create table if not exists public.gamewave_room_reports (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete set null,
  category text not null check (category in (
    'harassment', 'cheating', 'spam', 'disruptive_behavior', 'safety_concern', 'other'
  )),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  constraint gamewave_room_report_details_length check (char_length(details) <= 1000),
  constraint gamewave_room_report_not_self check (reported_user_id is null or reported_user_id <> reporter_user_id)
);

create index if not exists gamewave_room_reports_room_status_idx
  on public.gamewave_room_reports(room_id, status, created_at desc);
create index if not exists gamewave_room_reports_reporter_idx
  on public.gamewave_room_reports(reporter_user_id, created_at desc);

alter table public.gamewave_room_bans enable row level security;
alter table public.gamewave_room_reports enable row level security;

revoke all on table public.gamewave_room_bans from public, anon, authenticated;
revoke all on table public.gamewave_room_reports from public, anon, authenticated;
grant select, insert, update, delete on table public.gamewave_room_bans to service_role;
grant select, insert, update, delete on table public.gamewave_room_reports to service_role;

-- A revoked or expired ban stops blocking future joins. The database enforces
-- this check for both public-room joins and invite redemption, independent of UI.
create or replace function gamewave_private.gamewave_enforce_room_ban()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if new.role <> 'host' and exists (
    select 1
    from public.gamewave_room_bans b
    where b.room_id = new.room_id
      and b.user_id = new.user_id
      and b.revoked_at is null
      and (b.expires_at is null or b.expires_at > now())
  ) then
    raise exception 'room_member_banned' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function gamewave_private.gamewave_enforce_room_ban() from public, anon, authenticated;

drop trigger if exists gamewave_room_member_ban_guard on public.gamewave_room_members;
create trigger gamewave_room_member_ban_guard
  before insert or update of room_id, user_id, role
  on public.gamewave_room_members
  for each row execute function gamewave_private.gamewave_enforce_room_ban();

create or replace function gamewave_private.gamewave_moderate_room_member(
  p_room_id uuid,
  p_target_user_id uuid,
  p_action text,
  p_reason text default null,
  p_duration_seconds integer default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_target_role text;
  v_reason text := coalesce(nullif(btrim(p_reason), ''), 'Room policy enforcement');
  v_expiry timestamptz;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_action not in ('kick', 'ban', 'unban') then raise exception 'invalid_moderation_action'; end if;
  if p_target_user_id is null or p_target_user_id = v_actor then raise exception 'invalid_moderation_target'; end if;
  if char_length(v_reason) > 500 then raise exception 'moderation_reason_too_long'; end if;
  if p_action = 'ban' and p_duration_seconds is not null
     and (p_duration_seconds < 60 or p_duration_seconds > 7776000) then
    raise exception 'invalid_ban_duration';
  end if;

  select r.host_user_id into v_host
  from public.gamewave_rooms r
  where r.id = p_room_id and r.status in ('open', 'playing')
  for update;
  if not found then raise exception 'room_not_found_or_closed'; end if;
  if v_host <> v_actor
     or not exists (
       select 1 from public.gamewave_room_members m
       where m.room_id = p_room_id and m.user_id = v_actor and m.role = 'host'
     ) then
    raise exception 'host_permission_required' using errcode = '42501';
  end if;
  if p_target_user_id = v_host then raise exception 'cannot_moderate_room_host'; end if;

  if p_action = 'unban' then
    update public.gamewave_room_bans
       set revoked_at = now()
     where room_id = p_room_id and user_id = p_target_user_id and revoked_at is null;
    if not found then raise exception 'room_ban_not_found'; end if;
  else
    select m.role into v_target_role
    from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = p_target_user_id
    for update;
    if not found then raise exception 'target_not_room_member'; end if;
    if v_target_role = 'host' then raise exception 'cannot_moderate_room_host'; end if;

    if p_action = 'ban' then
      v_expiry := case when p_duration_seconds is null then null
                       else now() + make_interval(secs => p_duration_seconds) end;
      insert into public.gamewave_room_bans(room_id, user_id, banned_by, reason, created_at, expires_at, revoked_at)
      values(p_room_id, p_target_user_id, v_actor, v_reason, now(), v_expiry, null)
      on conflict (room_id, user_id) where revoked_at is null
      do update set banned_by = excluded.banned_by,
                    reason = excluded.reason,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at,
                    revoked_at = null;
    end if;

    delete from public.gamewave_room_members
    where room_id = p_room_id and user_id = p_target_user_id;
  end if;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values (
    p_room_id,
    v_actor,
    case p_action when 'kick' then 'room.member_kicked'
                  when 'ban' then 'room.member_banned'
                  else 'room.member_unbanned' end,
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'reason', v_reason,
      'duration_seconds', case when p_action = 'ban' then p_duration_seconds else null end
    )
  );
end;
$$;

create or replace function gamewave_private.gamewave_report_room_member(
  p_room_id uuid,
  p_reported_user_id uuid,
  p_category text,
  p_details text default ''
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_report_id uuid;
  v_details text := coalesce(p_details, '');
  v_report_count integer;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_category not in ('harassment', 'cheating', 'spam', 'disruptive_behavior', 'safety_concern', 'other') then
    raise exception 'invalid_report_category';
  end if;
  if char_length(v_details) > 1000 then raise exception 'report_details_too_long'; end if;
  if p_reported_user_id is not null and p_reported_user_id = v_actor then raise exception 'cannot_report_self'; end if;
  if not exists (
    select 1 from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = v_actor
  ) then raise exception 'room_membership_required' using errcode = '42501'; end if;
  if p_reported_user_id is not null and not exists (
    select 1 from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = p_reported_user_id
  ) then raise exception 'reported_user_not_room_member'; end if;

  select count(*) into v_report_count
  from public.gamewave_room_reports r
  where r.reporter_user_id = v_actor and r.created_at > now() - interval '1 hour';
  if v_report_count >= 5 then raise exception 'report_rate_limited'; end if;

  insert into public.gamewave_room_reports(room_id, reporter_user_id, reported_user_id, category, details)
  values(p_room_id, v_actor, p_reported_user_id, p_category, v_details)
  returning id into v_report_id;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values(p_room_id, v_actor, 'room.member_reported',
    jsonb_build_object('report_id', v_report_id, 'reported_user_id', p_reported_user_id, 'category', p_category));
  return v_report_id;
end;
$$;

create or replace function gamewave_private.gamewave_list_room_reports(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_reports jsonb;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select r.host_user_id into v_host from public.gamewave_rooms r where r.id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_host <> v_actor then raise exception 'host_permission_required' using errcode = '42501'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'reporter_user_id', r.reporter_user_id,
    'reported_user_id', r.reported_user_id,
    'category', r.category,
    'details', r.details,
    'status', r.status,
    'created_at', r.created_at,
    'resolved_by', r.resolved_by,
    'resolved_at', r.resolved_at
  ) order by r.created_at desc), '[]'::jsonb)
  into v_reports
  from public.gamewave_room_reports r
  where r.room_id = p_room_id;
  return v_reports;
end;
$$;

create or replace function gamewave_private.gamewave_review_room_report(
  p_report_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_room_id uuid;
  v_host uuid;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_status not in ('reviewing', 'resolved', 'dismissed') then raise exception 'invalid_report_status'; end if;
  select rr.room_id into v_room_id
  from public.gamewave_room_reports rr
  where rr.id = p_report_id
  for update;
  if not found then raise exception 'room_report_not_found'; end if;
  select r.host_user_id into v_host from public.gamewave_rooms r where r.id = v_room_id;
  if v_host <> v_actor then raise exception 'host_permission_required' using errcode = '42501'; end if;

  update public.gamewave_room_reports
  set status = p_status,
      resolved_by = v_actor,
      resolved_at = case when p_status in ('resolved', 'dismissed') then now() else null end
  where id = p_report_id;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values(v_room_id, v_actor, 'room.report_' || p_status, jsonb_build_object('report_id', p_report_id));
end;
$$;

-- Explicitly restrict all privileged moderation implementations.
revoke all on function gamewave_private.gamewave_moderate_room_member(uuid,uuid,text,text,integer) from public, anon;
revoke all on function gamewave_private.gamewave_report_room_member(uuid,uuid,text,text) from public, anon;
revoke all on function gamewave_private.gamewave_list_room_reports(uuid) from public, anon;
revoke all on function gamewave_private.gamewave_review_room_report(uuid,text) from public, anon;
grant execute on function gamewave_private.gamewave_moderate_room_member(uuid,uuid,text,text,integer) to authenticated;
grant execute on function gamewave_private.gamewave_report_room_member(uuid,uuid,text,text) to authenticated;
grant execute on function gamewave_private.gamewave_list_room_reports(uuid) to authenticated;
grant execute on function gamewave_private.gamewave_review_room_report(uuid,text) to authenticated;

-- The public API is invoker-only and can only enter the private definer routines.
create or replace function public.gamewave_moderate_room_member(
  p_room_id uuid, p_target_user_id uuid, p_action text,
  p_reason text default null, p_duration_seconds integer default null
)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_moderate_room_member(p_room_id,p_target_user_id,p_action,p_reason,p_duration_seconds); $$;

create or replace function public.gamewave_report_room_member(
  p_room_id uuid, p_reported_user_id uuid, p_category text, p_details text default ''
)
returns uuid language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_report_room_member(p_room_id,p_reported_user_id,p_category,p_details); $$;

create or replace function public.gamewave_list_room_reports(p_room_id uuid)
returns jsonb language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_list_room_reports(p_room_id); $$;

create or replace function public.gamewave_review_room_report(p_report_id uuid, p_status text)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_review_room_report(p_report_id,p_status); $$;

revoke all on function public.gamewave_moderate_room_member(uuid,uuid,text,text,integer) from public, anon;
revoke all on function public.gamewave_report_room_member(uuid,uuid,text,text) from public, anon;
revoke all on function public.gamewave_list_room_reports(uuid) from public, anon;
revoke all on function public.gamewave_review_room_report(uuid,text) from public, anon;
grant execute on function public.gamewave_moderate_room_member(uuid,uuid,text,text,integer) to authenticated;
grant execute on function public.gamewave_report_room_member(uuid,uuid,text,text) to authenticated;
grant execute on function public.gamewave_list_room_reports(uuid) to authenticated;
grant execute on function public.gamewave_review_room_report(uuid,text) to authenticated;


-- Imported from GameWave source migration: 017_gamewave_ban_management.sql
-- GameWave active ban listing for room hosts.
-- New forward-only migration; never rewrite an already-applied GameWave migration.

create or replace function gamewave_private.gamewave_list_room_bans(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_bans jsonb;
begin
  if v_actor is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select r.host_user_id
    into v_host
  from public.gamewave_rooms r
  where r.id = p_room_id;

  if not found then raise exception 'room_not_found'; end if;
  if v_host <> v_actor then
    raise exception 'host_permission_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'user_id', b.user_id,
    'reason', b.reason,
    'created_at', b.created_at,
    'expires_at', b.expires_at
  ) order by b.created_at desc), '[]'::jsonb)
  into v_bans
  from public.gamewave_room_bans b
  where b.room_id = p_room_id
    and b.revoked_at is null
    and (b.expires_at is null or b.expires_at > now());

  return v_bans;
end;
$$;

revoke all on function gamewave_private.gamewave_list_room_bans(uuid) from public, anon;
grant execute on function gamewave_private.gamewave_list_room_bans(uuid) to authenticated;

create or replace function public.gamewave_list_room_bans(p_room_id uuid)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select gamewave_private.gamewave_list_room_bans(p_room_id);
$$;

revoke all on function public.gamewave_list_room_bans(uuid) from public, anon;
grant execute on function public.gamewave_list_room_bans(uuid) to authenticated;


-- Imported from GameWave source migration: 018_gamewave_realtime_room_events.sql
-- Enable authenticated room discovery and membership presence updates through Supabase Realtime.
grant select on public.gamewave_rooms, public.gamewave_room_members to authenticated;
do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    begin alter publication supabase_realtime add table public.gamewave_rooms; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.gamewave_room_members; exception when duplicate_object then null; end;
  end if;
end $$;
