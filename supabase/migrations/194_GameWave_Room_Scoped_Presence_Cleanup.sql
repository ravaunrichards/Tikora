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
