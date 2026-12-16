-- Persist LIVE battles and advance goals/scores from real gift events.
create table if not exists public.live_battles (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  started_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  team_a_score bigint not null default 0 check (team_a_score >= 0),
  team_b_score bigint not null default 0 check (team_b_score >= 0),
  winner_team text check (winner_team in ('a','b','tie')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create unique index if not exists one_active_battle_per_live_room
  on public.live_battles(room_id) where status = 'active';

create table if not exists public.live_battle_participants (
  battle_id uuid not null references public.live_battles(id) on delete cascade,
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team text not null default 'a' check (team in ('a','b')),
  joined_at timestamptz not null default now(),
  primary key (battle_id, user_id)
);

alter table public.live_battles enable row level security;
alter table public.live_battle_participants enable row level security;

create policy "battle state visible to live room viewers"
on public.live_battles for select
using (public.can_view_tikora_live_room(room_id));

create policy "battle participants visible to room viewers"
on public.live_battle_participants for select
using (public.can_view_tikora_live_room(room_id));

create or replace function public.start_tikora_live_battle(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host uuid;
  v_battle_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id into v_host from public.live_rooms
  where id = p_room_id and status = 'live';
  if v_host is null or v_host <> auth.uid() then
    raise exception 'Only the LIVE host can start a battle';
  end if;

  select id into v_battle_id from public.live_battles
  where room_id = p_room_id and status = 'active';
  if v_battle_id is not null then return v_battle_id; end if;

  insert into public.live_battles(room_id,started_by)
  values (p_room_id,auth.uid())
  returning id into v_battle_id;

  insert into public.live_battle_participants(battle_id,room_id,user_id,team)
  select v_battle_id, p.room_id, p.user_id, p.team
  from public.live_participants p
  where p.room_id = p_room_id
  on conflict (battle_id,user_id) do update set team = excluded.team;

  return v_battle_id;
end;
$$;

create or replace function public.end_tikora_live_battle(p_battle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_battle public.live_battles%rowtype;
  v_winner text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select b.* into v_battle
  from public.live_battles b
  join public.live_rooms r on r.id = b.room_id
  where b.id = p_battle_id and r.host_id = auth.uid()
  for update of b;
  if not found then raise exception 'Battle not found or you are not the host'; end if;
  if v_battle.status <> 'active' then raise exception 'Battle has already ended'; end if;

  v_winner := case
    when v_battle.team_a_score > v_battle.team_b_score then 'a'
    when v_battle.team_b_score > v_battle.team_a_score then 'b'
    else 'tie'
  end;

  update public.live_battles
  set status = 'completed', winner_team = v_winner, ended_at = now()
  where id = p_battle_id;

  return jsonb_build_object(
    'battle_id', p_battle_id,
    'winner_team', v_winner,
    'team_a_score', v_battle.team_a_score,
    'team_b_score', v_battle.team_b_score
  );
end;
$$;

create or replace function public.update_tikora_goals_and_battles_from_gift()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_team text;
begin
  update public.live_goals
  set current_value = current_value + new.coins_spent,
      status = case when current_value + new.coins_spent >= target_value then 'completed' else status end,
      completed_at = case when current_value + new.coins_spent >= target_value then now() else completed_at end
  where room_id = new.room_id
    and goal_type = 'gift'
    and status = 'active';

  select bp.team into v_team
  from public.live_battles b
  join public.live_battle_participants bp on bp.battle_id = b.id
  where b.room_id = new.room_id
    and b.status = 'active'
    and bp.user_id = new.recipient_id
  limit 1;

  if v_team = 'a' then
    update public.live_battles
    set team_a_score = team_a_score + new.coins_spent
    where room_id = new.room_id and status = 'active';
  elsif v_team = 'b' then
    update public.live_battles
    set team_b_score = team_b_score + new.coins_spent
    where room_id = new.room_id and status = 'active';
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_update_goal_battle_after_gift on public.gift_events;
create trigger tikora_update_goal_battle_after_gift
after insert on public.gift_events
for each row execute function public.update_tikora_goals_and_battles_from_gift();

create or replace function public.sync_tikora_battle_participant_team()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
begin
  insert into public.live_battle_participants(battle_id,room_id,user_id,team)
  select b.id, new.room_id, new.user_id, new.team
  from public.live_battles b
  where b.room_id = new.room_id and b.status = 'active'
  on conflict (battle_id,user_id) do update set team = excluded.team;
  return new;
end;
$$;

drop trigger if exists tikora_sync_live_battle_participant on public.live_participants;
create trigger tikora_sync_live_battle_participant
after insert or update of team on public.live_participants
for each row execute function public.sync_tikora_battle_participant_team();

grant execute on function public.start_tikora_live_battle(uuid) to authenticated;
grant execute on function public.end_tikora_live_battle(uuid) to authenticated;
