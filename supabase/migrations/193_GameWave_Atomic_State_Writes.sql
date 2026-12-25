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
