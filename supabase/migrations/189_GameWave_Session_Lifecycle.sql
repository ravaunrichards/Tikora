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
