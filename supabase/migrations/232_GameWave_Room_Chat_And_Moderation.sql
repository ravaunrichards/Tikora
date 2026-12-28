-- GameWave room chat, moderation and per-member chat permissions.
-- Canonical migration is managed by TIKORA; no separate GameWave database.

alter table public.gamewave_room_media_permissions
  add column if not exists allow_chat boolean not null default true;

create table if not exists public.gamewave_room_chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  sender_display_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by uuid references auth.users(id) on delete set null
);

create index if not exists gamewave_room_chat_messages_room_created_idx
  on public.gamewave_room_chat_messages(room_id, created_at desc, id desc);

create index if not exists gamewave_room_chat_messages_sender_created_idx
  on public.gamewave_room_chat_messages(room_id, sender_user_id, created_at desc);

alter table public.gamewave_room_chat_messages enable row level security;
revoke all on table public.gamewave_room_chat_messages from public, anon, authenticated;
grant select on table public.gamewave_room_chat_messages to authenticated;
grant select, insert, update, delete on table public.gamewave_room_chat_messages to service_role;

drop policy if exists gamewave_room_chat_messages_select_active_member
  on public.gamewave_room_chat_messages;
create policy gamewave_room_chat_messages_select_active_member
  on public.gamewave_room_chat_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.gamewave_room_members m
      join public.gamewave_rooms r on r.id = m.room_id
      where m.room_id = gamewave_room_chat_messages.room_id
        and m.user_id = (select auth.uid())
        and m.state = 'connected'
        and r.status in ('open', 'playing')
    )
  );

create or replace function gamewave_private.gamewave_send_room_chat_message(
  p_room_id uuid,
  p_body text
)
returns table (
  id uuid,
  room_id uuid,
  sender_user_id uuid,
  sender_display_name text,
  body text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_room_status text;
  v_role text;
  v_allow_chat boolean := true;
  v_body text := btrim(coalesce(p_body, ''));
  v_display_name text := 'Player';
  v_recent_count integer := 0;
  v_message public.gamewave_room_chat_messages%rowtype;
begin
  if v_actor is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_room_id is null or char_length(v_body) < 1 or char_length(v_body) > 500 then
    raise exception 'invalid_chat_message' using errcode = '22023';
  end if;
  if v_body ~ '[[:cntrl:]]' then
    raise exception 'chat_message_contains_control_characters' using errcode = '22023';
  end if;

  select r.status, m.role, coalesce(p.allow_chat, true)
    into v_room_status, v_role, v_allow_chat
  from public.gamewave_rooms r
  join public.gamewave_room_members m
    on m.room_id = r.id and m.user_id = v_actor and m.state = 'connected'
  left join public.gamewave_room_media_permissions p
    on p.room_id = r.id and p.user_id = v_actor
  where r.id = p_room_id
  for update of r, m;

  if not found or v_room_status not in ('open', 'playing')
     or v_role not in ('host', 'player', 'spectator') then
    raise exception 'active_gamewave_room_membership_required' using errcode = '42501';
  end if;
  if not v_allow_chat then
    raise exception 'room_chat_permission_denied' using errcode = '42501';
  end if;

  -- Serialize sends per room/user to make the rate limit race-safe.
  perform pg_advisory_xact_lock(hashtextextended(p_room_id::text || ':' || v_actor::text, 0));
  select count(*)::integer
    into v_recent_count
  from public.gamewave_room_chat_messages m
  where m.room_id = p_room_id
    and m.sender_user_id = v_actor
    and m.created_at > now() - interval '5 seconds';
  if v_recent_count >= 4 then
    raise exception 'chat_rate_limited' using errcode = '57014';
  end if;

  select coalesce(
    nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data ->> 'display_name', ''), '[[:cntrl:]]', '', 'g')), 80), ''),
    nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data ->> 'full_name', ''), '[[:cntrl:]]', '', 'g')), 80), ''),
    nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data ->> 'name', ''), '[[:cntrl:]]', '', 'g')), 80), ''),
    nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data ->> 'username', ''), '[[:cntrl:]]', '', 'g')), 80), ''),
    'Player'
  )
    into v_display_name
  from auth.users u
  where u.id = v_actor;

  insert into public.gamewave_room_chat_messages (
    room_id, sender_user_id, sender_display_name, body
  ) values (
    p_room_id, v_actor, v_display_name, v_body
  )
  returning * into v_message;

  return query select
    v_message.id,
    v_message.room_id,
    v_message.sender_user_id,
    v_message.sender_display_name,
    v_message.body,
    v_message.created_at;
end;
$$;

revoke all on function gamewave_private.gamewave_send_room_chat_message(uuid, text)
  from public, anon;
grant execute on function gamewave_private.gamewave_send_room_chat_message(uuid, text)
  to authenticated;

create or replace function public.gamewave_send_room_chat_message(
  p_room_id uuid,
  p_body text
)
returns table (
  id uuid,
  room_id uuid,
  sender_user_id uuid,
  sender_display_name text,
  body text,
  created_at timestamptz
)
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select * from gamewave_private.gamewave_send_room_chat_message(p_room_id, p_body);
$$;

revoke all on function public.gamewave_send_room_chat_message(uuid, text)
  from public, anon;
grant execute on function public.gamewave_send_room_chat_message(uuid, text)
  to authenticated;

create or replace function gamewave_private.gamewave_set_room_chat_permission(
  p_room_id uuid,
  p_target_user_id uuid,
  p_allow_chat boolean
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
  if p_room_id is null or p_target_user_id is null or p_target_user_id = v_actor or p_allow_chat is null then
    raise exception 'invalid_chat_permission_input' using errcode = '22023';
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
    on m.room_id = r.id
   and m.user_id = p_target_user_id
   and m.state = 'connected'
  where r.id = p_room_id and r.status in ('open', 'playing')
  for update of r, m;

  if not found or v_host <> v_actor then
    raise exception 'active_host_permission_required' using errcode = '42501';
  end if;
  if v_target_role is null or v_target_role not in ('player', 'spectator') then
    raise exception 'invalid_permission_target_role';
  end if;

  insert into public.gamewave_room_media_permissions (
    room_id, user_id, allow_chat, updated_by, updated_at
  ) values (
    p_room_id, p_target_user_id, p_allow_chat, v_actor, now()
  )
  on conflict (room_id, user_id) do update set
    allow_chat = excluded.allow_chat,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values (
    p_room_id,
    v_actor,
    'room.member_chat_permission_updated',
    jsonb_build_object('target_user_id', p_target_user_id, 'allow_chat', p_allow_chat)
  );
end;
$$;

revoke all on function gamewave_private.gamewave_set_room_chat_permission(uuid, uuid, boolean)
  from public, anon;
grant execute on function gamewave_private.gamewave_set_room_chat_permission(uuid, uuid, boolean)
  to authenticated;

create or replace function public.gamewave_set_room_chat_permission(
  p_room_id uuid,
  p_target_user_id uuid,
  p_allow_chat boolean
)
returns void
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select gamewave_private.gamewave_set_room_chat_permission(p_room_id, p_target_user_id, p_allow_chat);
$$;

revoke all on function public.gamewave_set_room_chat_permission(uuid, uuid, boolean)
  from public, anon;
grant execute on function public.gamewave_set_room_chat_permission(uuid, uuid, boolean)
  to authenticated;

create or replace function gamewave_private.gamewave_moderate_room_chat_message(
  p_room_id uuid,
  p_message_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_deleted integer := 0;
begin
  if v_actor is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_room_id is null or p_message_id is null then
    raise exception 'invalid_chat_moderation_input' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.gamewave_rooms r
    join public.gamewave_room_members m on m.room_id = r.id
    where r.id = p_room_id
      and r.host_user_id = v_actor
      and r.status in ('open', 'playing')
      and m.user_id = v_actor
      and m.role = 'host'
      and m.state = 'connected'
  ) then
    raise exception 'active_host_permission_required' using errcode = '42501';
  end if;

  update public.gamewave_room_chat_messages
  set body = '[message removed by host]',
      moderated_at = now(),
      moderated_by = v_actor
  where id = p_message_id and room_id = p_room_id and moderated_at is null;
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'chat_message_not_found' using errcode = 'P0002';
  end if;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values (
    p_room_id,
    v_actor,
    'room.chat_message_moderated',
    jsonb_build_object('message_id', p_message_id)
  );
end;
$$;

revoke all on function gamewave_private.gamewave_moderate_room_chat_message(uuid, uuid)
  from public, anon;
grant execute on function gamewave_private.gamewave_moderate_room_chat_message(uuid, uuid)
  to authenticated;

create or replace function public.gamewave_moderate_room_chat_message(
  p_room_id uuid,
  p_message_id uuid
)
returns void
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select gamewave_private.gamewave_moderate_room_chat_message(p_room_id, p_message_id);
$$;

revoke all on function public.gamewave_moderate_room_chat_message(uuid, uuid)
  from public, anon;
grant execute on function public.gamewave_moderate_room_chat_message(uuid, uuid)
  to authenticated;

comment on table public.gamewave_room_chat_messages is
  'GameWave room chat messages, readable only by connected members and writable through the rate-limited authenticated RPC. Host moderation is soft-delete/audited so subscribers can receive a realtime UPDATE without exposing deleted content in normal chat queries.';

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'gamewave_room_chat_messages'
     ) then
    execute 'alter publication supabase_realtime add table public.gamewave_room_chat_messages';
  end if;
end;
$$;
