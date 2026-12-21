-- Phase 8 runtime completion: expiry, scheduled starts, admin controls and achievements.
alter table public.live_battles
  add column if not exists combo_gift_count integer not null default 0,
  add column if not exists best_streak integer not null default 0;

create table if not exists public.live_battle_achievements (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.live_battles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_key text not null,
  created_at timestamptz not null default now(),
  unique (battle_id,user_id,achievement_key)
);
alter table public.live_battle_achievements enable row level security;
drop policy if exists "battle achievements visible to room viewers" on public.live_battle_achievements;
create policy "battle achievements visible to room viewers"
on public.live_battle_achievements for select to authenticated
using (exists(select 1 from public.live_battles b where b.id=battle_id and public.can_view_tikora_live_room(b.room_id)));
revoke insert,update,delete,truncate,references,trigger on public.live_battle_achievements from public,anon,authenticated;
grant select on public.live_battle_achievements to authenticated;

-- Ensure the match creator snapshots all current independent LIVE co-host participants.
create or replace function public.create_tikora_live_match(
  p_room_id uuid, p_battle_type text default 'team',
  p_duration_seconds integer default 300, p_scheduled_at timestamptz default null
) returns uuid
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_host uuid; v_id uuid; v_status text; v_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_battle_type not in ('individual','team') then raise exception 'Invalid battle type'; end if;
  if p_duration_seconds not between 30 and 3600 then raise exception 'Match duration must be 30 to 3600 seconds'; end if;
  select host_id into v_host from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host is null or v_host<>auth.uid() then raise exception 'Only the LIVE host can create a match'; end if;
  if exists(select 1 from public.live_battles where room_id=p_room_id and status in ('active','scheduled')) then
    raise exception 'A LIVE match already exists for this room';
  end if;
  v_status:=case when p_scheduled_at is not null and p_scheduled_at>now() then 'scheduled' else 'active' end;
  insert into public.live_battles(room_id,started_by,status,battle_type,duration_seconds,scheduled_at,started_at,ends_at)
  values(p_room_id,auth.uid(),v_status,p_battle_type,p_duration_seconds,p_scheduled_at,
    case when v_status='active' then now() else p_scheduled_at end,
    case when v_status='active' then now()+make_interval(secs=>p_duration_seconds) else null end)
  returning id into v_id;
  insert into public.live_battle_participants(battle_id,room_id,user_id,team,is_captain)
  values(v_id,p_room_id,auth.uid(),'a',true) on conflict(battle_id,user_id) do nothing;
  insert into public.live_battle_participants(battle_id,room_id,user_id,team)
  select v_id,lp.room_id,lp.user_id,case when p_battle_type='individual' then 'b' else lp.team end from public.live_participants lp where lp.room_id=p_room_id and lp.role='co_host'
  on conflict(battle_id,user_id) do nothing;
  if p_battle_type='individual' then
    select count(*) into v_count from public.live_battle_participants where battle_id=v_id;
    if v_count<>2 then raise exception 'Individual battle requires exactly two LIVE hosts'; end if;
  end if;
  update public.live_battles set last_event_sequence=1 where id=v_id;
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(v_id,1,'match_created',auth.uid(),jsonb_build_object('battle_type',p_battle_type,'duration_seconds',p_duration_seconds,'status',v_status,'score_rule','1 point per coin'));
  return v_id;
end;
$$;

-- Correct the legacy start RPC and preserve idempotent room-level start behavior.
create or replace function public.start_tikora_live_battle(p_room_id uuid)
returns uuid
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_host uuid; v_id uuid; v_status text; v_type text; v_count integer; v_duration integer; v_scheduled timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id into v_host from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host is null or v_host<>auth.uid() then raise exception 'Only the LIVE host can start a battle'; end if;
  select id,status,battle_type,duration_seconds,scheduled_at
    into v_id,v_status,v_type,v_duration,v_scheduled
  from public.live_battles where room_id=p_room_id and status in ('scheduled','active')
  order by started_at desc limit 1 for update;
  if v_id is null then return public.create_tikora_live_match(p_room_id,'team',300,null); end if;
  if v_status='active' then return v_id; end if;
  if v_scheduled is not null and v_scheduled>now() then raise exception 'Match is scheduled for a later time'; end if;
  select count(*) into v_count from public.live_battle_participants where battle_id=v_id;
  if v_type='individual' and v_count<>2 then raise exception 'Individual battle requires two accepted participants'; end if;
  update public.live_battles set status='active',started_at=now(),ends_at=now()+make_interval(secs=>v_duration)
  where id=v_id;
  return v_id;
end;
$$;

-- Server-side Power-Up eligibility: real creator level, active participant, cooldown and comeback rule.
create or replace function public.use_tikora_live_battle_powerup(p_battle_id uuid,p_powerup_id text)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_p public.live_battle_powerups%rowtype;
  v_team text; v_level integer; v_score_a bigint; v_score_b bigint; v_seq bigint; v_use uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_b from public.live_battles where id=p_battle_id for update;
  if not found or v_b.status<>'active' then raise exception 'Match is not active'; end if;
  if v_b.ends_at is not null and v_b.ends_at<=now() then raise exception 'Match duration has elapsed'; end if;
  select bp.team,p.creator_level into v_team,v_level
  from public.live_battle_participants bp join public.profiles p on p.id=bp.user_id
  where bp.battle_id=p_battle_id and bp.user_id=auth.uid();
  if v_team is null then raise exception 'Only match participants can use Power-Ups'; end if;
  select * into v_p from public.live_battle_powerups where id=p_powerup_id and enabled;
  if not found then raise exception 'Power-Up is unavailable'; end if;
  if v_level<v_p.min_participant_level then raise exception 'Participant level requirement not met'; end if;
  if exists(select 1 from public.live_battle_powerup_uses where battle_id=p_battle_id and actor_id=auth.uid()
    and powerup_id=p_powerup_id and created_at>now()-interval '60 seconds') then
    raise exception 'Power-Up is on cooldown';
  end if;
  select team_a_score,team_b_score into v_score_a,v_score_b from public.live_battles where id=p_battle_id;
  if p_powerup_id='comeback_surge' and not ((v_team='a' and v_score_a<v_score_b) or (v_team='b' and v_score_b<v_score_a)) then
    raise exception 'Comeback Surge is only available to the trailing team';
  end if;
  insert into public.live_battle_powerup_uses(battle_id,powerup_id,actor_id,team,points_awarded)
  values(p_battle_id,p_powerup_id,auth.uid(),v_team,v_p.points_bonus) returning id into v_use;
  update public.live_battles set team_a_score=team_a_score+case when v_team='a' then v_p.points_bonus else 0 end,
    team_b_score=team_b_score+case when v_team='b' then v_p.points_bonus else 0 end,
    last_event_sequence=last_event_sequence+1
  where id=p_battle_id returning last_event_sequence into v_seq;
  update public.live_battle_participants set individual_score=individual_score+v_p.points_bonus
  where battle_id=p_battle_id and user_id=auth.uid();
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(p_battle_id,v_seq,'powerup_used',auth.uid(),jsonb_build_object('powerup_id',p_powerup_id,'team',v_team,'points',v_p.points_bonus,'use_id',v_use));
  return jsonb_build_object('use_id',v_use,'points_awarded',v_p.points_bonus,'team',v_team);
end;
$$;

-- A cron-safe worker activates scheduled matches and finalizes elapsed matches with immutable snapshots.
create or replace function public.complete_expired_tikora_live_battles()
returns integer
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_winner text; v_snapshot jsonb; v_seq bigint; v_count integer:=0;
begin
  for v_b in
    select * from public.live_battles
    where (status='scheduled' and scheduled_at<=now()) or (status='active' and ends_at<=now())
    order by coalesce(scheduled_at,ends_at)
    for update skip locked
  loop
    if v_b.status='scheduled' then
      update public.live_battles set status='active',started_at=now(),ends_at=now()+make_interval(secs=>duration_seconds),
        last_event_sequence=last_event_sequence+1 where id=v_b.id returning last_event_sequence into v_seq;
      insert into public.live_battle_event_log(battle_id,sequence,event_type,payload)
      values(v_b.id,v_seq,'match_started',jsonb_build_object('ends_at',now()+make_interval(secs=>v_b.duration_seconds)));
    else
      v_winner:=case when v_b.team_a_score>v_b.team_b_score then 'a' when v_b.team_b_score>v_b.team_a_score then 'b' else 'tie' end;
      select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'team',team,'score',individual_score) order by individual_score desc),'[]'::jsonb)
      into v_snapshot from public.live_battle_participants where battle_id=v_b.id;
      update public.live_battles set status='completed',winner_team=v_winner,ended_at=now(),final_snapshot=v_snapshot,
        last_event_sequence=last_event_sequence+1 where id=v_b.id returning last_event_sequence into v_seq;
      insert into public.live_battle_results(battle_id,room_id,battle_type,winner_team,team_a_score,team_b_score,participant_snapshot)
      values(v_b.id,v_b.room_id,v_b.battle_type,v_winner,v_b.team_a_score,v_b.team_b_score,v_snapshot)
      on conflict(battle_id) do nothing;
      insert into public.live_battle_event_log(battle_id,sequence,event_type,payload)
      values(v_b.id,v_seq,'match_completed',jsonb_build_object('winner_team',v_winner,'team_a_score',v_b.team_a_score,'team_b_score',v_b.team_b_score,'automatic',true));
      if v_winner in ('a','b') then
        insert into public.live_battle_achievements(battle_id,user_id,achievement_key)
        select v_b.id,user_id,'first_match_win' from public.live_battle_participants
        where battle_id=v_b.id and team=v_winner on conflict do nothing;
        if v_b.comeback_count>0 then
          insert into public.live_battle_achievements(battle_id,user_id,achievement_key)
          select v_b.id,user_id,'comeback_win' from public.live_battle_participants
          where battle_id=v_b.id and team=v_winner on conflict do nothing;
        end if;
      end if;
    end if;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.admin_manage_tikora_live_battle(p_battle_id uuid,p_action text)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_winner text; v_snapshot jsonb; v_seq bigint;
begin
  perform public.require_tikora_admin();
  if p_action not in ('force_end','cancel') then raise exception 'Unsupported administrative battle action'; end if;
  select * into v_b from public.live_battles where id=p_battle_id for update;
  if not found or v_b.status not in ('scheduled','active') then raise exception 'Open match not found'; end if;
  if p_action='cancel' then
    update public.live_battles set status='cancelled',ended_at=now(),last_event_sequence=last_event_sequence+1
    where id=p_battle_id returning last_event_sequence into v_seq;
    insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
    values(p_battle_id,v_seq,'match_cancelled',auth.uid(),jsonb_build_object('admin_action',true));
    return jsonb_build_object('battle_id',p_battle_id,'status','cancelled');
  end if;
  v_winner:=case when v_b.team_a_score>v_b.team_b_score then 'a' when v_b.team_b_score>v_b.team_a_score then 'b' else 'tie' end;
  select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'team',team,'score',individual_score) order by individual_score desc),'[]'::jsonb)
  into v_snapshot from public.live_battle_participants where battle_id=p_battle_id;
  update public.live_battles set status='completed',winner_team=v_winner,ended_at=now(),final_snapshot=v_snapshot,
    last_event_sequence=last_event_sequence+1 where id=p_battle_id returning last_event_sequence into v_seq;
  insert into public.live_battle_results(battle_id,room_id,battle_type,winner_team,team_a_score,team_b_score,participant_snapshot)
  values(p_battle_id,v_b.room_id,v_b.battle_type,v_winner,v_b.team_a_score,v_b.team_b_score,v_snapshot)
  on conflict(battle_id) do nothing;
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(p_battle_id,v_seq,'match_force_ended',auth.uid(),jsonb_build_object('winner_team',v_winner,'admin_action',true));
  return jsonb_build_object('battle_id',p_battle_id,'status','completed','winner_team',v_winner);
end;
$$;

-- Keep score rules and combo information in the auditable event stream.
create or replace function public.update_tikora_goals_and_battles_from_gift()
returns trigger
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_team text; v_seq bigint; v_points bigint; v_next_a bigint; v_next_b bigint;
begin
  update public.live_goals set current_value=current_value+new.coins_spent,
    status=case when current_value+new.coins_spent>=target_value then 'completed' else status end,
    completed_at=case when current_value+new.coins_spent>=target_value then now() else completed_at end
  where room_id=new.room_id and goal_type='gift' and status='active';
  select b.* into v_b from public.live_battles b
  join public.live_battle_participants bp on bp.battle_id=b.id and bp.user_id=new.recipient_id
  where b.room_id=new.room_id and b.status='active' and (b.ends_at is null or b.ends_at>new.created_at)
  for update of b;
  if not found then return new; end if;
  select team into v_team from public.live_battle_participants where battle_id=v_b.id and user_id=new.recipient_id;
  if v_team is null then return new; end if;
  v_points:=greatest(new.coins_spent,0);
  if v_points=0 then return new; end if;
  v_seq:=v_b.last_event_sequence+1;
  insert into public.live_battle_score_events(battle_id,room_id,gift_event_id,sender_id,recipient_id,team,points,sequence)
  values(v_b.id,new.room_id,new.id,new.sender_id,new.recipient_id,v_team,v_points,v_seq)
  on conflict(gift_event_id) do nothing;
  if not found then return new; end if;
  v_next_a:=v_b.team_a_score+case when v_team='a' then v_points else 0 end;
  v_next_b:=v_b.team_b_score+case when v_team='b' then v_points else 0 end;
  update public.live_battles set last_event_sequence=v_seq,team_a_score=v_next_a,team_b_score=v_next_b,
    combo_gift_count=combo_gift_count+case when coalesce(new.combo_count,1)>1 then 1 else 0 end,
    winning_streak=case when (v_team='a' and v_next_a>v_next_b) or (v_team='b' and v_next_b>v_next_a) then winning_streak+1 else 0 end,
    best_streak=greatest(best_streak,case when (v_team='a' and v_next_a>v_next_b) or (v_team='b' and v_next_b>v_next_a) then winning_streak+1 else 0 end),
    comeback_count=comeback_count+case when (v_team='a' and v_b.team_a_score<v_b.team_b_score) or (v_team='b' and v_b.team_b_score<v_b.team_a_score) then 1 else 0 end
  where id=v_b.id;
  update public.live_battle_participants set individual_score=individual_score+v_points
  where battle_id=v_b.id and user_id=new.recipient_id;
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(v_b.id,v_seq,'gift_scored',new.sender_id,jsonb_build_object('gift_event_id',new.id,'recipient_id',new.recipient_id,
    'team',v_team,'points',v_points,'combo_count',coalesce(new.combo_count,1),'scoring_rule','1 point per coin'));
  return new;
end;
$$;

grant execute on function public.admin_manage_tikora_live_battle(uuid,text) to authenticated;
revoke all on function public.admin_manage_tikora_live_battle(uuid,text) from public,anon;
revoke all on function public.complete_expired_tikora_live_battles() from public,anon,authenticated;
grant execute on function public.complete_expired_tikora_live_battles() to postgres;

do $$
declare v_job bigint;
begin
  select jobid into v_job from cron.job where jobname='tikora-live-battle-expiry';
  if v_job is not null then perform cron.unschedule(v_job); end if;
  perform cron.schedule('tikora-live-battle-expiry','* * * * *','select public.complete_expired_tikora_live_battles();');
end;
$$;
