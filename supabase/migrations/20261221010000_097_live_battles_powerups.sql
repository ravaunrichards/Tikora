-- Phase 8: auditable, server-authoritative LIVE battles and Power-Ups.
-- Additive migration; preserves existing LIVE room and gifting contracts.

alter table public.live_battles
  add column if not exists battle_type text not null default 'team',
  add column if not exists duration_seconds integer not null default 300,
  add column if not exists scheduled_at timestamptz,
  add column if not exists ends_at timestamptz,
  add column if not exists rules_version integer not null default 1,
  add column if not exists score_rules jsonb not null default '{"gift_coin_points":1,"powerups_enabled":true}'::jsonb,
  add column if not exists last_event_sequence bigint not null default 0,
  add column if not exists comeback_count integer not null default 0,
  add column if not exists winning_streak integer not null default 0,
  add column if not exists final_snapshot jsonb;

alter table public.live_battles drop constraint if exists live_battles_status_check;
alter table public.live_battles add constraint live_battles_status_check
  check (status in ('scheduled','active','completed','cancelled'));
alter table public.live_battles drop constraint if exists live_battles_battle_type_check;
alter table public.live_battles add constraint live_battles_battle_type_check
  check (battle_type in ('individual','team'));
alter table public.live_battles drop constraint if exists live_battles_duration_seconds_check;
alter table public.live_battles add constraint live_battles_duration_seconds_check
  check (duration_seconds between 30 and 3600);

alter table public.live_battle_participants
  add column if not exists individual_score bigint not null default 0,
  add column if not exists is_captain boolean not null default false;

create table if not exists public.live_battle_invitations (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.live_battles(id) on delete cascade,
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  team text not null default 'b' check (team in ('a','b')),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','expired')),
  expires_at timestamptz not null default now() + interval '2 minutes',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (battle_id, invitee_id)
);

create table if not exists public.live_battle_score_events (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.live_battles(id) on delete cascade,
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  gift_event_id uuid not null unique references public.gift_events(id) on delete restrict,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id) on delete restrict,
  team text not null check (team in ('a','b')),
  points bigint not null check (points > 0),
  sequence bigint not null,
  created_at timestamptz not null default now(),
  unique (battle_id, sequence)
);

create table if not exists public.live_battle_event_log (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.live_battles(id) on delete cascade,
  sequence bigint not null,
  event_type text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (battle_id, sequence)
);

create table if not exists public.live_battle_powerups (
  id text primary key,
  name text not null,
  description text not null,
  points_bonus bigint not null check (points_bonus > 0),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 300),
  min_participant_level integer not null default 1,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.live_battle_powerups(id,name,description,points_bonus,duration_seconds,min_participant_level)
values
 ('momentum_boost','Momentum Boost','Adds a fixed, disclosed bonus to the active participant score.',100,0,1),
 ('comeback_surge','Comeback Surge','Available only to the trailing side; applies a fixed comeback bonus.',150,0,1),
 ('streak_shield','Streak Shield','Records a defensive streak activation and adds a modest fixed bonus.',50,30,1)
on conflict (id) do nothing;

create table if not exists public.live_battle_powerup_uses (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.live_battles(id) on delete cascade,
  powerup_id text not null references public.live_battle_powerups(id),
  actor_id uuid not null references public.profiles(id) on delete restrict,
  team text not null check (team in ('a','b')),
  points_awarded bigint not null check (points_awarded > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.live_battle_results (
  battle_id uuid primary key references public.live_battles(id) on delete cascade,
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  battle_type text not null,
  winner_team text check (winner_team in ('a','b','tie')),
  team_a_score bigint not null,
  team_b_score bigint not null,
  participant_snapshot jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now()
);

create unique index if not exists one_open_battle_per_live_room
  on public.live_battles(room_id) where status in ('active','scheduled');
create index if not exists live_battle_invites_inbox_idx
  on public.live_battle_invitations(invitee_id,status,expires_at);
create index if not exists live_battle_history_room_idx
  on public.live_battles(room_id,started_at desc);
create index if not exists live_battle_score_events_battle_idx
  on public.live_battle_score_events(battle_id,sequence);
create index if not exists live_battle_event_log_battle_idx
  on public.live_battle_event_log(battle_id,sequence);
create index if not exists live_battle_powerup_uses_actor_idx
  on public.live_battle_powerup_uses(battle_id,actor_id,created_at desc);

alter table public.live_battle_invitations enable row level security;
alter table public.live_battle_score_events enable row level security;
alter table public.live_battle_event_log enable row level security;
alter table public.live_battle_powerups enable row level security;
alter table public.live_battle_powerup_uses enable row level security;
alter table public.live_battle_results enable row level security;

drop policy if exists "battle invitations visible to participants" on public.live_battle_invitations;
create policy "battle invitations visible to participants"
on public.live_battle_invitations for select to authenticated
using (auth.uid() = inviter_id or auth.uid() = invitee_id);
drop policy if exists "battle score events visible to room viewers" on public.live_battle_score_events;
create policy "battle score events visible to room viewers"
on public.live_battle_score_events for select to authenticated
using (public.can_view_tikora_live_room(room_id));
drop policy if exists "battle event log visible to room viewers" on public.live_battle_event_log;
create policy "battle event log visible to room viewers"
on public.live_battle_event_log for select to authenticated
using (exists (select 1 from public.live_battles b where b.id = battle_id and public.can_view_tikora_live_room(b.room_id)));
drop policy if exists "enabled battle powerups are public" on public.live_battle_powerups;
create policy "enabled battle powerups are public"
on public.live_battle_powerups for select to authenticated using (enabled);
drop policy if exists "battle powerup uses visible to room viewers" on public.live_battle_powerup_uses;
create policy "battle powerup uses visible to room viewers"
on public.live_battle_powerup_uses for select to authenticated
using (exists (select 1 from public.live_battles b where b.id = battle_id and public.can_view_tikora_live_room(b.room_id)));
drop policy if exists "battle results visible to room viewers" on public.live_battle_results;
create policy "battle results visible to room viewers"
on public.live_battle_results for select to authenticated
using (public.can_view_tikora_live_room(room_id));

-- No client insert/update/delete policies are provided for score, result, invitation or Power-Up ledgers.

create or replace function public.create_tikora_live_match(
  p_room_id uuid,
  p_battle_type text default 'team',
  p_duration_seconds integer default 300,
  p_scheduled_at timestamptz default null
) returns uuid
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_host uuid; v_id uuid; v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_battle_type not in ('individual','team') then raise exception 'Invalid battle type'; end if;
  if p_duration_seconds not between 30 and 3600 then raise exception 'Match duration must be 30 to 3600 seconds'; end if;
  select host_id into v_host from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host is null or v_host <> auth.uid() then raise exception 'Only the LIVE host can create a match'; end if;
  if exists(select 1 from public.live_battles where room_id=p_room_id and status in ('active','scheduled')) then
    raise exception 'A LIVE match already exists for this room';
  end if;
  v_status := case when p_scheduled_at is not null and p_scheduled_at > now() then 'scheduled' else 'active' end;
  insert into public.live_battles(room_id,started_by,status,battle_type,duration_seconds,scheduled_at,started_at,ends_at)
  values(p_room_id,auth.uid(),v_status,p_battle_type,p_duration_seconds,p_scheduled_at,
    case when v_status='active' then now() else coalesce(p_scheduled_at,now()) end,
    case when v_status='active' then now()+make_interval(secs=>p_duration_seconds) else null end)
  returning id into v_id;
  insert into public.live_battle_participants(battle_id,room_id,user_id,team,is_captain)
  values(v_id,p_room_id,auth.uid(),'a',true)
  on conflict (battle_id,user_id) do nothing;
  insert into public.live_battle_participants(battle_id,room_id,user_id,team)
  select v_id,lp.room_id,lp.user_id,lp.team from public.live_participants lp where lp.room_id=p_room_id
  on conflict (battle_id,user_id) do nothing;
  update public.live_battles set last_event_sequence=1 where id=v_id;
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(v_id,1,'match_created',auth.uid(),jsonb_build_object('battle_type',p_battle_type,'duration_seconds',p_duration_seconds,'status',v_status));
  return v_id;
end;
$$;

create or replace function public.invite_tikora_live_match_participant(
  p_battle_id uuid, p_invitee_id uuid, p_team text default 'b'
) returns uuid
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_room uuid; v_host uuid; v_status text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  select b.room_id,r.host_id,b.status into v_room,v_host,v_status
  from public.live_battles b join public.live_rooms r on r.id=b.room_id
  where b.id=p_battle_id for update of b;
  if v_room is null or v_host<>auth.uid() then raise exception 'Only the LIVE host can invite participants'; end if;
  if v_status not in ('scheduled','active') then raise exception 'Match is not accepting invitations'; end if;
  if p_invitee_id=auth.uid() then raise exception 'You cannot invite yourself'; end if;
  if not exists(select 1 from public.live_participants where room_id=v_room and user_id=p_invitee_id and role='co_host') then raise exception 'Invitee must be an active independent LIVE co-host'; end if;
  insert into public.live_battle_invitations(battle_id,room_id,inviter_id,invitee_id,team)
  values(p_battle_id,v_room,auth.uid(),p_invitee_id,p_team)
  on conflict(battle_id,invitee_id) do update set
    inviter_id=excluded.inviter_id,team=excluded.team,status='pending',
    expires_at=now()+interval '2 minutes',responded_at=null
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.respond_tikora_live_match_invitation(p_invitation_id uuid,p_accept boolean)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_inv public.live_battle_invitations%rowtype; v_type text; v_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_inv from public.live_battle_invitations
  where id=p_invitation_id and invitee_id=auth.uid() for update;
  if not found then raise exception 'Invitation not found'; end if;
  if v_inv.status<>'pending' or v_inv.expires_at<=now() then
    update public.live_battle_invitations set status='expired' where id=p_invitation_id and status='pending';
    raise exception 'Invitation is no longer valid';
  end if;
  select battle_type into v_type from public.live_battles where id=v_inv.battle_id and status in ('scheduled','active') for update;
  if not found then raise exception 'Match is no longer available'; end if;
  if p_accept then
    if not exists(select 1 from public.live_participants where room_id=v_inv.room_id and user_id=auth.uid() and role='co_host') then
      raise exception 'Only an active independent LIVE co-host can accept this battle invitation';
    end if;
    select count(*) into v_count from public.live_battle_participants where battle_id=v_inv.battle_id;
    if v_type='individual' and v_count>=2 then raise exception 'Individual matches allow exactly two participants'; end if;
    insert into public.live_battle_participants(battle_id,room_id,user_id,team)
    values(v_inv.battle_id,v_inv.room_id,auth.uid(),v_inv.team)
    on conflict(battle_id,user_id) do nothing;
  end if;
  update public.live_battle_invitations set status=case when p_accept then 'accepted' else 'declined' end,responded_at=now()
  where id=p_invitation_id;
  return jsonb_build_object('battle_id',v_inv.battle_id,'status',case when p_accept then 'accepted' else 'declined' end);
end;
$$;

create or replace function public.start_tikora_live_battle(p_room_id uuid)
returns uuid
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_host uuid; v_id uuid; v_status text; v_type text; v_count integer; v_duration integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id into v_host from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host is null or v_host<>auth.uid() then raise exception 'Only the LIVE host can start a battle'; end if;
  select id,status,battle_type,duration_seconds into v_id,v_status,v_type,v_duration
  from public.live_battles where room_id=p_room_id and status in ('scheduled','active') order by started_at desc limit 1 for update;
  if v_id is not null and v_status='active' then return v_id; end if;
  if v_id is null then
    return public.create_tikora_live_match(p_room_id,'team',300,null);
  end if;
  select count(*) into v_count from public.live_battle_participants where battle_id=v_id;
  if v_type='individual' and v_count<>2 then raise exception 'Individual battle requires two accepted participants'; end if;
  update public.live_battles set status='active',started_at=now(),ends_at=now()+make_interval(secs=>v_duration)
  where id=v_id;
  return v_id;
end;
$$;

create or replace function public.use_tikora_live_battle_powerup(p_battle_id uuid,p_powerup_id text)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_p public.live_battle_powerups%rowtype; v_team text; v_score_a bigint; v_score_b bigint; v_seq bigint; v_use uuid; v_level integer;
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
  if exists(select 1 from public.live_battle_powerup_uses where battle_id=p_battle_id and actor_id=auth.uid() and powerup_id=p_powerup_id and created_at>now()-interval '60 seconds') then
    raise exception 'Power-Up is on cooldown';
  end if;
  select team_a_score,team_b_score into v_score_a,v_score_b from public.live_battles where id=p_battle_id;
  if p_powerup_id='comeback_surge' and not ((v_team='a' and v_score_a<v_score_b) or (v_team='b' and v_score_b<v_score_a)) then
    raise exception 'Comeback Surge is only available to the trailing team';
  end if;
  insert into public.live_battle_powerup_uses(battle_id,powerup_id,actor_id,team,points_awarded)
  values(p_battle_id,p_powerup_id,auth.uid(),v_team,v_p.points_bonus) returning id into v_use;
  update public.live_battles set
    team_a_score=team_a_score+case when v_team='a' then v_p.points_bonus else 0 end,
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

-- Replace the old gift trigger body with an idempotent score-ledger write.
create or replace function public.update_tikora_goals_and_battles_from_gift()
returns trigger
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_team text; v_seq bigint; v_points bigint;
begin
  update public.live_goals
  set current_value=current_value+new.coins_spent,
      status=case when current_value+new.coins_spent>=target_value then 'completed' else status end,
      completed_at=case when current_value+new.coins_spent>=target_value then now() else completed_at end
  where room_id=new.room_id and goal_type='gift' and status='active';

  select b.* into v_b
  from public.live_battles b
  join public.live_battle_participants bp on bp.battle_id=b.id and bp.user_id=new.recipient_id
  where b.room_id=new.room_id and b.status='active'
    and (b.ends_at is null or b.ends_at>new.created_at)
  for update of b;
  if not found then return new; end if;
  select team into v_team from public.live_battle_participants
  where battle_id=v_b.id and user_id=new.recipient_id;
  if v_team is null then return new; end if;
  v_points:=greatest(new.coins_spent,0);
  if v_points=0 then return new; end if;

  v_seq:=v_b.last_event_sequence+1;
  insert into public.live_battle_score_events(battle_id,room_id,gift_event_id,sender_id,recipient_id,team,points,sequence)
  values(v_b.id,new.room_id,new.id,new.sender_id,new.recipient_id,v_team,v_points,v_seq)
  on conflict(gift_event_id) do nothing;
  if not found then return new; end if;
  update public.live_battles set
    last_event_sequence=v_seq,
    team_a_score=team_a_score+case when v_team='a' then v_points else 0 end,
    team_b_score=team_b_score+case when v_team='b' then v_points else 0 end,
    comeback_count=comeback_count+case when (v_team='a' and v_b.team_a_score<v_b.team_b_score) or (v_team='b' and v_b.team_b_score<v_b.team_a_score) then 1 else 0 end
  where id=v_b.id;
  update public.live_battle_participants set individual_score=individual_score+v_points
  where battle_id=v_b.id and user_id=new.recipient_id;
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(v_b.id,v_seq,'gift_scored',new.sender_id,jsonb_build_object('gift_event_id',new.id,'recipient_id',new.recipient_id,'team',v_team,'points',v_points));
  return new;
end;
$$;

create or replace function public.end_tikora_live_battle(p_battle_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare v_b public.live_battles%rowtype; v_winner text; v_snapshot jsonb; v_seq bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select b.* into v_b from public.live_battles b
  join public.live_rooms r on r.id=b.room_id
  where b.id=p_battle_id and r.host_id=auth.uid()
  for update of b;
  if not found then raise exception 'Match not found or you are not the host'; end if;
  if v_b.status<>'active' then raise exception 'Match has already ended'; end if;
  v_winner:=case when v_b.team_a_score>v_b.team_b_score then 'a' when v_b.team_b_score>v_b.team_a_score then 'b' else 'tie' end;
  select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'team',team,'score',individual_score) order by individual_score desc),'[]'::jsonb)
  into v_snapshot from public.live_battle_participants where battle_id=p_battle_id;
  update public.live_battles set status='completed',winner_team=v_winner,ended_at=now(),
    final_snapshot=v_snapshot,last_event_sequence=last_event_sequence+1
  where id=p_battle_id returning last_event_sequence into v_seq;
  insert into public.live_battle_results(battle_id,room_id,battle_type,winner_team,team_a_score,team_b_score,participant_snapshot)
  values(p_battle_id,v_b.room_id,v_b.battle_type,v_winner,v_b.team_a_score,v_b.team_b_score,v_snapshot)
  on conflict(battle_id) do nothing;
  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(p_battle_id,v_seq,'match_completed',auth.uid(),jsonb_build_object('winner_team',v_winner,'team_a_score',v_b.team_a_score,'team_b_score',v_b.team_b_score));
  return jsonb_build_object('battle_id',p_battle_id,'winner_team',v_winner,'team_a_score',v_b.team_a_score,'team_b_score',v_b.team_b_score,'participants',v_snapshot);
end;
$$;

grant execute on function public.create_tikora_live_match(uuid,text,integer,timestamptz) to authenticated;
grant execute on function public.invite_tikora_live_match_participant(uuid,uuid,text) to authenticated;
grant execute on function public.respond_tikora_live_match_invitation(uuid,boolean) to authenticated;
grant execute on function public.start_tikora_live_battle(uuid) to authenticated;
grant execute on function public.use_tikora_live_battle_powerup(uuid,text) to authenticated;
grant execute on function public.end_tikora_live_battle(uuid) to authenticated;

revoke all on function public.create_tikora_live_match(uuid,text,integer,timestamptz) from public, anon;
revoke all on function public.invite_tikora_live_match_participant(uuid,uuid,text) from public, anon;
revoke all on function public.respond_tikora_live_match_invitation(uuid,boolean) from public, anon;
revoke all on function public.start_tikora_live_battle(uuid) from public, anon;
revoke all on function public.use_tikora_live_battle_powerup(uuid,text) from public, anon;
revoke all on function public.end_tikora_live_battle(uuid) from public, anon;

-- Read-only aggregate views for public battle and team leaderboards.
create or replace view public.live_battle_leaderboard
with (security_invoker=true) as
select bp.user_id, count(*) filter(where b.status='completed')::bigint as matches_played,
       count(*) filter(where b.status='completed' and
         ((bp.team='a' and b.winner_team='a') or (bp.team='b' and b.winner_team='b')))::bigint as matches_won,
       coalesce(sum(bp.individual_score),0)::bigint as total_points
from public.live_battle_participants bp
join public.live_battles b on b.id=bp.battle_id
group by bp.user_id;

create or replace view public.live_battle_team_leaderboard
with (security_invoker=true) as
select team, count(*)::bigint as matches_played,
       count(*) filter(where (team='a' and winner_team='a') or (team='b' and winner_team='b'))::bigint as matches_won,
       coalesce(sum(case when team='a' then team_a_score else team_b_score end),0)::bigint as total_points
from public.live_battles
cross join (values('a'::text),('b'::text)) t(team)
where status='completed'
group by team;

grant select on public.live_battle_leaderboard,public.live_battle_team_leaderboard to authenticated;
