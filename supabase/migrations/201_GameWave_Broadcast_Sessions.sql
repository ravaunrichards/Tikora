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
