-- GameWave per-participant broadcast and gameplay permissions.
-- Canonical production application is owned by TIKORA migration 231.
-- This is the corresponding GameWave source module; do not apply it separately.

create schema if not exists gamewave_private;
revoke all on schema gamewave_private from public, anon;
grant usage on schema gamewave_private to authenticated;

create table if not exists public.gamewave_room_media_permissions (
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  allow_camera boolean not null default false,
  allow_microphone boolean not null default false,
  allow_screen_share boolean not null default false,
  allow_game_input boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists gamewave_room_media_permissions_user_idx
  on public.gamewave_room_media_permissions(user_id, updated_at desc);

alter table public.gamewave_room_media_permissions enable row level security;
revoke all on table public.gamewave_room_media_permissions from public, anon, authenticated;
grant select on table public.gamewave_room_media_permissions to authenticated;
grant select, insert, update, delete on table public.gamewave_room_media_permissions to service_role;

drop policy if exists gamewave_room_media_permissions_select_self_or_host
  on public.gamewave_room_media_permissions;
create policy gamewave_room_media_permissions_select_self_or_host
  on public.gamewave_room_media_permissions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.gamewave_rooms r
      where r.id = gamewave_room_media_permissions.room_id
        and r.host_user_id = (select auth.uid())
    )
  );

create or replace function gamewave_private.gamewave_set_room_media_permissions(
  p_room_id uuid,
  p_target_user_id uuid,
  p_allow_camera boolean,
  p_allow_microphone boolean,
  p_allow_screen_share boolean,
  p_allow_game_input boolean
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
begin
  if v_actor is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_room_id is null or p_target_user_id is null or p_target_user_id = v_actor
     or p_allow_camera is null or p_allow_microphone is null
     or p_allow_screen_share is null or p_allow_game_input is null then
    raise exception 'invalid_media_permission_input';
  end if;

  select r.host_user_id, m.role
    into v_host, v_target_role
  from public.gamewave_rooms r
  join public.gamewave_room_members host_member
    on host_member.room_id = r.id
   and host_member.user_id = v_actor
   and host_member.role = 'host'
   and host_member.state = 'connected'
  join public.gamewave_room_members m
    on m.room_id = r.id and m.user_id = p_target_user_id
  where r.id = p_room_id and r.status in ('open', 'playing')
  for update of r, m;

  if not found or v_host <> v_actor then
    raise exception 'active_host_permission_required' using errcode = '42501';
  end if;
  if v_target_role not in ('player', 'spectator') then
    raise exception 'invalid_permission_target_role';
  end if;
  if v_target_role = 'spectator' and p_allow_game_input then
    raise exception 'spectator_game_input_forbidden' using errcode = '42501';
  end if;

  insert into public.gamewave_room_media_permissions (
    room_id, user_id, allow_camera, allow_microphone,
    allow_screen_share, allow_game_input, updated_by, updated_at
  ) values (
    p_room_id, p_target_user_id, p_allow_camera, p_allow_microphone,
    p_allow_screen_share, p_allow_game_input, v_actor, now()
  )
  on conflict (room_id, user_id) do update set
    allow_camera = excluded.allow_camera,
    allow_microphone = excluded.allow_microphone,
    allow_screen_share = excluded.allow_screen_share,
    allow_game_input = excluded.allow_game_input,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values (
    p_room_id, v_actor, 'room.member_media_permissions_updated',
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'allow_camera', p_allow_camera,
      'allow_microphone', p_allow_microphone,
      'allow_screen_share', p_allow_screen_share,
      'allow_game_input', p_allow_game_input
    )
  );
end;
$$;

revoke all on function gamewave_private.gamewave_set_room_media_permissions(uuid,uuid,boolean,boolean,boolean,boolean)
  from public, anon;
grant execute on function gamewave_private.gamewave_set_room_media_permissions(uuid,uuid,boolean,boolean,boolean,boolean)
  to authenticated;

create or replace function public.gamewave_set_room_media_permissions(
  p_room_id uuid,
  p_target_user_id uuid,
  p_allow_camera boolean,
  p_allow_microphone boolean,
  p_allow_screen_share boolean,
  p_allow_game_input boolean
)
returns void
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select gamewave_private.gamewave_set_room_media_permissions(
    p_room_id, p_target_user_id, p_allow_camera, p_allow_microphone,
    p_allow_screen_share, p_allow_game_input
  );
$$;

revoke all on function public.gamewave_set_room_media_permissions(uuid,uuid,boolean,boolean,boolean,boolean)
  from public, anon;
grant execute on function public.gamewave_set_room_media_permissions(uuid,uuid,boolean,boolean,boolean,boolean)
  to authenticated;

comment on table public.gamewave_room_media_permissions is
  'Host-controlled, per-room participant media and game-input permissions. Only server functions can mutate these grants.';
