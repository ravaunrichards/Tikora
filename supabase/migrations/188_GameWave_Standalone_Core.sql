-- GameWave standalone core schema.
-- Run only in the dedicated GameWave Supabase project after reviewing the deployment target.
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
