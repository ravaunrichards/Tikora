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
