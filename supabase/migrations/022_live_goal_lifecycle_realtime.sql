-- Keep one active LIVE goal per room and make host goal changes atomic.
begin;

-- Older versions allowed multiple active goals in one room. Keep the newest,
-- and retire the others before enforcing the single-active-goal invariant.
with ranked_active_goals as (
  select
    id,
    row_number() over (
      partition by room_id
      order by created_at desc, id desc
    ) as active_position
  from public.live_goals
  where room_id is not null
    and status = 'active'
)
update public.live_goals as goals
set status = 'cancelled'
from ranked_active_goals as ranked
where goals.id = ranked.id
  and ranked.active_position > 1;

create unique index if not exists live_goals_one_active_per_room_idx
  on public.live_goals(room_id)
  where room_id is not null and status = 'active';

create or replace function public.set_tikora_live_goal(
  p_room_id uuid,
  p_goal_type text,
  p_title text,
  p_target_value bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_host_id uuid;
  v_goal public.live_goals%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_room_id is null then
    raise exception 'A LIVE room is required';
  end if;
  if p_goal_type is null or p_goal_type not in ('gift', 'viewer', 'like') then
    raise exception 'Unsupported LIVE goal type';
  end if;
  if p_title is null or char_length(trim(p_title)) not between 1 and 60 then
    raise exception 'Goal title must contain between 1 and 60 characters';
  end if;
  if p_target_value is null or p_target_value <= 0 then
    raise exception 'Goal target must be a positive number';
  end if;

  -- Lock the parent room so simultaneous goal saves serialize before the
  -- active-goal row is replaced.
  select rooms.host_id
    into v_room_host_id
  from public.live_rooms as rooms
  where rooms.id = p_room_id
    and rooms.status = 'live'
  for update;

  if v_room_host_id is null or v_room_host_id <> v_user_id then
    raise exception 'Only the active LIVE host can set a shared goal';
  end if;

  update public.live_goals
  set status = 'cancelled'
  where room_id = p_room_id
    and status = 'active';

  insert into public.live_goals (
    room_id,
    host_id,
    goal_type,
    title,
    target_value,
    current_value,
    is_public,
    status
  )
  values (
    p_room_id,
    v_user_id,
    p_goal_type,
    trim(p_title),
    p_target_value,
    0,
    true,
    'active'
  )
  returning * into v_goal;

  return jsonb_build_object(
    'id', v_goal.id,
    'title', v_goal.title,
    'goal_type', v_goal.goal_type,
    'target_value', v_goal.target_value,
    'current_value', v_goal.current_value,
    'status', v_goal.status
  );
end;
$$;

revoke all on function public.set_tikora_live_goal(uuid, text, text, bigint) from public, anon;
grant execute on function public.set_tikora_live_goal(uuid, text, text, bigint) to authenticated;

-- Publish progress and lifecycle changes to all clients watching the LIVE room.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'live_goals'
  ) then
    alter publication supabase_realtime add table public.live_goals;
  end if;
end;
$$;

commit;
