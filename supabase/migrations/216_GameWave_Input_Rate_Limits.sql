-- Per-player input rate limiting for the authoritative simulation commit path.
create table if not exists public.gamewave_input_rate_limits (
  session_id uuid not null references public.gamewave_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  event_count integer not null default 0 check (event_count >= 0),
  primary key (session_id,user_id)
);
alter table public.gamewave_input_rate_limits enable row level security;
revoke all on table public.gamewave_input_rate_limits from public, anon, authenticated;

create or replace function public.gamewave_commit_simulation_snapshot(
  p_session_id uuid,
  p_actor_user_id uuid,
  p_expected_sequence bigint,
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
  v_window_started_at timestamptz;
  v_event_count integer;
begin
  if p_actor_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_expected_sequence is null or p_expected_sequence < 0 then
    raise exception 'invalid_expected_sequence' using errcode = '22023';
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
  if not exists (
    select 1 from public.gamewave_room_members
    where room_id = v_session.room_id
      and user_id = p_actor_user_id
      and role in ('host','player')
  ) then
    raise exception 'player_membership_required' using errcode = '42501';
  end if;

  insert into public.gamewave_input_rate_limits(session_id,user_id,window_started_at,event_count)
  values(p_session_id,p_actor_user_id,now(),1)
  on conflict(session_id,user_id) do update
  set event_count = case
        when gamewave_input_rate_limits.window_started_at < now() - interval '1 second' then 1
        else gamewave_input_rate_limits.event_count + 1
      end,
      window_started_at = case
        when gamewave_input_rate_limits.window_started_at < now() - interval '1 second' then now()
        else gamewave_input_rate_limits.window_started_at
      end
  returning window_started_at,event_count into v_window_started_at,v_event_count;

  if v_event_count > 30 then
    raise exception 'input_rate_limited' using errcode = '54000';
  end if;

  select coalesce(max(sequence),0) into v_latest_sequence
  from public.gamewave_state_snapshots
  where session_id = p_session_id;

  if v_latest_sequence <> p_expected_sequence then
    raise exception 'stale_sequence' using errcode = '40001';
  end if;

  insert into public.gamewave_state_snapshots(session_id,sequence,state)
  values(p_session_id,v_latest_sequence + 1,p_state);

  return v_latest_sequence + 1;
end;
$$;

revoke all on function public.gamewave_commit_simulation_snapshot(uuid,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.gamewave_commit_simulation_snapshot(uuid,uuid,bigint,jsonb) to service_role;
