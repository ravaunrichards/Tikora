-- Host authorization must be explicit for every guest capability.
-- This migration is canonical only in TIKORA's shared Supabase project.

alter table public.gamewave_room_media_permissions
  alter column allow_game_input set default false,
  alter column allow_chat set default false;

-- Previous defaults could have persisted an implicit grant when a host changed
-- a different permission. Clear those implicit grants; hosts can re-authorize
-- each capability independently from the room's permission controls.
update public.gamewave_room_media_permissions
set allow_game_input = false,
    allow_chat = false
where allow_game_input is distinct from false
   or allow_chat is distinct from false;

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
  v_allow_chat boolean := false;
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

  select r.status, m.role, case when m.role = 'host' then true else coalesce(p.allow_chat, false) end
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

comment on column public.gamewave_room_media_permissions.allow_game_input is
  'False by default. Player input is allowed only after an explicit host grant; spectators cannot receive it.';
comment on column public.gamewave_room_media_permissions.allow_chat is
  'False by default for guests. Host chat remains enabled; guests require an explicit host grant.';
