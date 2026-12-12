-- TIKORA LIVE co-host team assignment for 2v2 broadcasts.
-- Team A contains the host plus one co-host; Team B contains two co-hosts.

alter table public.live_participants
  add column if not exists team_side text;

alter table public.live_participants
  drop constraint if exists live_participants_team_side_check;
alter table public.live_participants
  add constraint live_participants_team_side_check
  check (team_side is null or team_side in ('team_a','team_b'));


-- A co-host who leaves or is removed must release their team assignment.
create or replace function private.tikora_clear_inactive_cohost_team()
returns trigger
language plpgsql set search_path = ''
as $clear_team$
begin
  if new.role <> 'cohost' or new.status <> 'active' then
    new.team_side := null;
  elsif tg_op = 'UPDATE' then
    if old.status <> 'active' then
      new.team_side := null;
    end if;
  end if;
  return new;
end;
$clear_team$;

drop trigger if exists tikora_clear_inactive_cohost_team on public.live_participants;
create trigger tikora_clear_inactive_cohost_team
  before insert or update on public.live_participants
  for each row execute function private.tikora_clear_inactive_cohost_team();

create or replace function public.tikora_assign_live_cohost_team(
  p_session_id uuid,
  p_cohost_user_id uuid,
  p_team_side text
) returns void
language plpgsql security definer set search_path = ''
as $assign_cohost_team$
declare
  v_session public.live_sessions%rowtype;
  v_team_a integer;
  v_team_b integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team_side is null or p_team_side not in ('team_a','team_b') then raise exception 'Choose Team A or Team B'; end if;

  select * into v_session from public.live_sessions
  where id = p_session_id for update;

  if not found or v_session.host_user_id <> auth.uid() then
    raise exception 'Only the LIVE host can assign co-host teams';
  end if;

  update public.live_participants
  set team_side = p_team_side
  where session_id = p_session_id
    and user_id = p_cohost_user_id
    and role = 'cohost'
    and status = 'active';

  if not found then raise exception 'Active co-host not found'; end if;

  if v_session.cohost_layout = 'versus_2v2' then
    select
      1 + count(*) filter (where team_side = 'team_a'),
      count(*) filter (where team_side = 'team_b')
    into v_team_a, v_team_b
    from public.live_participants
    where session_id = p_session_id and role = 'cohost' and status = 'active';

    if v_team_a <> 2 or v_team_b <> 2 then
      raise exception 'Keep exactly two active hosts on each team before changing teams during 2v2';
    end if;
  end if;
end;
$assign_cohost_team$;

create or replace function public.tikora_set_live_cohost_layout(
  p_session_id uuid,
  p_layout text
) returns void
language plpgsql security definer set search_path = ''
as $set_layout$
declare
  v_session public.live_sessions%rowtype;
  v_hosts integer;
  v_team_a integer;
  v_team_b integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_layout not in ('grid_2','grid_3','grid_4','versus_1v1','versus_2v2') then
    raise exception 'Unsupported co-host layout';
  end if;

  select * into v_session
  from public.live_sessions
  where id = p_session_id
  for update;

  if not found or v_session.host_user_id <> auth.uid() then
    raise exception 'Only the LIVE host can change the co-host layout';
  end if;

  select 1 + count(*) into v_hosts
  from public.live_participants
  where session_id = p_session_id
    and role = 'cohost'
    and status = 'active';

  if p_layout in ('grid_2','versus_1v1') and v_hosts <> 2 then
    raise exception 'This layout requires exactly two active hosts';
  end if;
  if p_layout = 'grid_3' and v_hosts <> 3 then
    raise exception 'This layout requires exactly three active hosts';
  end if;
  if p_layout in ('grid_4','versus_2v2') and v_hosts <> 4 then
    raise exception 'This layout requires exactly four active hosts';
  end if;

  if p_layout = 'versus_2v2' then
    select
      1 + count(*) filter (where team_side = 'team_a'),
      count(*) filter (where team_side = 'team_b')
    into v_team_a, v_team_b
    from public.live_participants
    where session_id = p_session_id and role = 'cohost' and status = 'active';

    if v_team_a <> 2 or v_team_b <> 2 then
      raise exception '2v2 requires the host plus one co-host on Team A and two co-hosts on Team B';
    end if;
  end if;

  update public.live_sessions set cohost_layout = p_layout, updated_at = now()
  where id = p_session_id;
end;
$set_layout$;

revoke all on function public.tikora_assign_live_cohost_team(uuid,uuid,text) from public;
grant execute on function public.tikora_assign_live_cohost_team(uuid,uuid,text) to authenticated;
