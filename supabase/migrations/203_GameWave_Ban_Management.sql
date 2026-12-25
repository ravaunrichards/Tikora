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
