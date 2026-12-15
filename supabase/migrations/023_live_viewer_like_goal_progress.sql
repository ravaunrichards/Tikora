-- Complete reference-driven LIVE Viewer and Like goals using trusted server activity.
-- Viewer goals count each active viewer once per goal. Like goals count each
-- authenticated viewer action even after Top Viewer score points are capped.

begin;

create table if not exists public.live_goal_viewer_progress (
  goal_id uuid not null references public.live_goals(id) on delete cascade,
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  counted_at timestamptz not null default now(),
  primary key (goal_id, user_id)
);

alter table public.live_goal_viewer_progress enable row level security;
revoke all on public.live_goal_viewer_progress from public, anon, authenticated;

create index if not exists live_goal_viewer_progress_room_idx
  on public.live_goal_viewer_progress(room_id, goal_id);

comment on table public.live_goal_viewer_progress is
  'Internal deduplication ledger: a viewer advances a particular LIVE viewer goal at most once. Client roles have no table access.';

create or replace function public.advance_tikora_live_goal(
  p_room_id uuid,
  p_goal_type text,
  p_increment bigint
)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if p_room_id is null
    or p_goal_type is null
    or p_goal_type not in ('viewer', 'like')
    or p_increment is null
    or p_increment <= 0 then
    raise exception 'Invalid LIVE goal progress update';
  end if;

  update public.live_goals as goals
  set current_value = least(goals.target_value, goals.current_value + p_increment),
      status = case
        when goals.current_value + p_increment >= goals.target_value then 'completed'
        else goals.status
      end,
      completed_at = case
        when goals.current_value + p_increment >= goals.target_value then coalesce(goals.completed_at, now())
        else goals.completed_at
      end
  where goals.room_id = p_room_id
    and goals.goal_type = p_goal_type
    and goals.status = 'active';
end;
$$;

revoke all on function public.advance_tikora_live_goal(uuid, text, bigint)
  from public, anon, authenticated;

-- Count each eligible viewer once for each active Viewer goal. The dedupe row
-- handles repeated 30-second heartbeats and concurrent reconnects safely.
create or replace function public.record_tikora_live_goal_viewer_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  with newly_counted as (
    insert into public.live_goal_viewer_progress(goal_id, room_id, user_id)
    select goals.id, goals.room_id, new.user_id
    from public.live_goals as goals
    join public.live_rooms as rooms on rooms.id = goals.room_id
    where goals.room_id = new.room_id
      and goals.goal_type = 'viewer'
      and goals.status = 'active'
      and new.last_heartbeat_at >= now() - interval '90 seconds'
      and new.user_id <> rooms.host_id
      and not exists (
        select 1
        from public.live_participants as participants
        where participants.room_id = new.room_id
          and participants.user_id = new.user_id
      )
      and not exists (
        select 1
        from public.live_guest_participants as guests
        where guests.room_id = new.room_id
          and guests.user_id = new.user_id
      )
    on conflict (goal_id, user_id) do nothing
    returning goal_id
  ),
  increments as (
    select goal_id, count(*)::bigint as amount
    from newly_counted
    group by goal_id
  )
  update public.live_goals as goals
  set current_value = least(goals.target_value, goals.current_value + increments.amount),
      status = case
        when goals.current_value + increments.amount >= goals.target_value then 'completed'
        else goals.status
      end,
      completed_at = case
        when goals.current_value + increments.amount >= goals.target_value then coalesce(goals.completed_at, now())
        else goals.completed_at
      end
  from increments
  where goals.id = increments.goal_id
    and goals.status = 'active';

  return new;
end;
$$;

drop trigger if exists tikora_live_goal_viewer_progress on public.live_room_viewer_activity;
create trigger tikora_live_goal_viewer_progress
after insert or update of last_heartbeat_at on public.live_room_viewer_activity
for each row execute function public.record_tikora_live_goal_viewer_progress();

revoke all on function public.record_tikora_live_goal_viewer_progress()
  from public, anon, authenticated;

-- When a host starts a Viewer goal, include viewers who have checked in
-- recently, rather than forcing them to leave and re-enter the room.
create or replace function public.seed_tikora_live_goal_viewers()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_initial_viewers bigint := 0;
begin
  if new.goal_type <> 'viewer' or new.room_id is null or new.status <> 'active' then
    return new;
  end if;

  insert into public.live_goal_viewer_progress(goal_id, room_id, user_id)
  select new.id, activity.room_id, activity.user_id
  from public.live_room_viewer_activity as activity
  join public.live_rooms as rooms on rooms.id = activity.room_id
  where activity.room_id = new.room_id
    and activity.last_heartbeat_at >= now() - interval '90 seconds'
    and activity.user_id <> rooms.host_id
    and not exists (
      select 1
      from public.live_participants as participants
      where participants.room_id = new.room_id
        and participants.user_id = activity.user_id
    )
    and not exists (
      select 1
      from public.live_guest_participants as guests
      where guests.room_id = new.room_id
        and guests.user_id = activity.user_id
    )
  on conflict (goal_id, user_id) do nothing;

  get diagnostics v_initial_viewers = row_count;

  update public.live_goals as goals
  set current_value = least(goals.target_value, v_initial_viewers),
      status = case
        when v_initial_viewers >= goals.target_value then 'completed'
        else goals.status
      end,
      completed_at = case
        when v_initial_viewers >= goals.target_value then now()
        else goals.completed_at
      end
  where goals.id = new.id
    and goals.status = 'active';

  return new;
end;
$$;

drop trigger if exists tikora_seed_live_goal_viewers on public.live_goals;
create trigger tikora_seed_live_goal_viewers
after insert on public.live_goals
for each row execute function public.seed_tikora_live_goal_viewers();

revoke all on function public.seed_tikora_live_goal_viewers()
  from public, anon, authenticated;

-- Backfill currently active Viewer goals when this migration is applied.
with newly_counted as (
  insert into public.live_goal_viewer_progress(goal_id, room_id, user_id)
  select goals.id, activity.room_id, activity.user_id
  from public.live_goals as goals
  join public.live_room_viewer_activity as activity on activity.room_id = goals.room_id
  join public.live_rooms as rooms on rooms.id = goals.room_id
  where goals.goal_type = 'viewer'
    and goals.status = 'active'
    and activity.last_heartbeat_at >= now() - interval '90 seconds'
    and activity.user_id <> rooms.host_id
    and not exists (
      select 1 from public.live_participants as participants
      where participants.room_id = goals.room_id and participants.user_id = activity.user_id
    )
    and not exists (
      select 1 from public.live_guest_participants as guests
      where guests.room_id = goals.room_id and guests.user_id = activity.user_id
    )
  on conflict (goal_id, user_id) do nothing
  returning goal_id
),
increments as (
  select goal_id, count(*)::bigint as amount
  from newly_counted
  group by goal_id
)
update public.live_goals as goals
set current_value = least(goals.target_value, goals.current_value + increments.amount),
    status = case
      when goals.current_value + increments.amount >= goals.target_value then 'completed'
      else goals.status
    end,
    completed_at = case
      when goals.current_value + increments.amount >= goals.target_value then coalesce(goals.completed_at, now())
      else goals.completed_at
    end
from increments
where goals.id = increments.goal_id
  and goals.status = 'active';

-- Preserve the existing Top Viewer anti-abuse cap (3 points per viewer per
-- 10-minute window) while counting every valid Like action toward Like goals.
create or replace function public.record_tikora_live_viewer_like(p_room_id uuid)
returns smallint
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_status text;
  v_window_start timestamptz;
  v_likes smallint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select rooms.host_id, rooms.status
    into v_host_id, v_status
  from public.live_rooms as rooms
  where rooms.id = p_room_id;

  if v_host_id is null or v_status <> 'live' then
    raise exception 'LIVE room is not active';
  end if;
  if not public.can_view_tikora_live_room(p_room_id) then
    raise exception 'You are not allowed to view this LIVE';
  end if;
  if auth.uid() = v_host_id
    or exists (
      select 1 from public.live_participants as participants
      where participants.room_id = p_room_id and participants.user_id = auth.uid()
    )
    or exists (
      select 1 from public.live_guest_participants as guests
      where guests.room_id = p_room_id and guests.user_id = auth.uid()
    ) then
    raise exception 'LIVE hosts and participants are not ranked as viewers';
  end if;

  v_window_start := date_trunc('hour', now())
    + floor(extract(minute from now()) / 10)::integer * interval '10 minutes';

  insert into public.live_room_viewer_engagement_windows(
    room_id, user_id, window_start, likes_awarded
  )
  values (p_room_id, auth.uid(), v_window_start, 1)
  on conflict (room_id, user_id, window_start) do update
  set likes_awarded = least(3, public.live_room_viewer_engagement_windows.likes_awarded + 1)
  returning likes_awarded into v_likes;

  perform public.advance_tikora_live_goal(p_room_id, 'like', 1);

  return coalesce(v_likes, 0);
end;
$$;

revoke all on function public.record_tikora_live_viewer_like(uuid) from public, anon;
grant execute on function public.record_tikora_live_viewer_like(uuid) to authenticated;

comment on function public.record_tikora_live_viewer_like(uuid) is
  'Records a valid viewer Like, preserves the 3-point Top Viewer cap per 10-minute window, and advances any active Like goal by one per action.';

commit;
