-- LIVE Match Power-Ups: reference artwork, server-authoritative effects and cooldowns.
-- Additive: preserves existing battle, gift and score ledgers.

alter table public.live_battles
  add column if not exists time_extensions_used integer not null default 0;

alter table public.live_battle_powerups
  add column if not exists effect_type text not null default 'score_bonus';

alter table public.live_battle_powerups
  drop constraint if exists live_battle_powerups_effect_type_check;
alter table public.live_battle_powerups
  add constraint live_battle_powerups_effect_type_check
  check (effect_type in ('score_bonus','team_shield','opponent_stun','time_extension'));

update public.live_battle_powerups
set enabled=false
where id in ('momentum_boost','comeback_surge','streak_shield');

insert into public.live_battle_powerups(id,name,description,points_bonus,duration_seconds,min_participant_level,effect_type,enabled)
values
 ('lightning_boost','Lightning Boost','Awards an immediate 100-point boost to the activating team.',100,0,1,'score_bonus',true),
 ('magic_mist','Magic Mist','Protects the activating team from one Stun Hammer for 30 seconds.',1,30,1,'team_shield',true),
 ('stun_hammer','Stun Hammer','Temporarily blocks the opposing team from activating match Power-Ups for 15 seconds.',1,15,1,'opponent_stun',true),
 ('time_maker','Time Maker','Adds 10 seconds to the active match. Limited to three activations per match.',1,0,1,'time_extension',true)
on conflict (id) do update set
 name=excluded.name,
 description=excluded.description,
 points_bonus=excluded.points_bonus,
 duration_seconds=excluded.duration_seconds,
 min_participant_level=excluded.min_participant_level,
 effect_type=excluded.effect_type,
 enabled=excluded.enabled;

create table if not exists public.live_battle_powerup_effects (
 id uuid primary key default gen_random_uuid(),
 battle_id uuid not null references public.live_battles(id) on delete cascade,
 powerup_id text not null references public.live_battle_powerups(id),
 actor_id uuid not null references public.profiles(id) on delete restrict,
 team text not null check (team in ('a','b')),
 target_team text not null check (target_team in ('a','b')),
 effect_type text not null check (effect_type in ('team_shield','opponent_stun')),
 activated_at timestamptz not null default now(),
 expires_at timestamptz not null,
 consumed_at timestamptz,
 created_at timestamptz not null default now(),
 check (target_team in ('a','b'))
);
create index if not exists live_battle_powerup_effects_active_idx
 on public.live_battle_powerup_effects(battle_id,target_team,effect_type,expires_at)
 where consumed_at is null;
alter table public.live_battle_powerup_effects enable row level security;
drop policy if exists "battle powerup effects visible to room viewers" on public.live_battle_powerup_effects;
create policy "battle powerup effects visible to room viewers"
 on public.live_battle_powerup_effects for select to authenticated
 using (exists (
   select 1 from public.live_battles b
   where b.id=battle_id and public.can_view_tikora_live_room(b.room_id)
 ));

create or replace function public.use_tikora_live_battle_powerup(p_battle_id uuid,p_powerup_id text)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare
 v_b public.live_battles%rowtype;
 v_p public.live_battle_powerups%rowtype;
 v_team text;
 v_target_team text;
 v_level integer;
 v_points bigint := 0;
 v_seq bigint;
 v_use uuid;
 v_effect uuid;
 v_seconds integer := 0;
 v_effect_result text := 'activated';
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_b from public.live_battles where id=p_battle_id for update;
 if not found or v_b.status<>'active' then raise exception 'Match is not active'; end if;
 if v_b.ends_at is not null and v_b.ends_at<=now() then raise exception 'Match duration has elapsed'; end if;

 select bp.team,p.creator_level into v_team,v_level
 from public.live_battle_participants bp
 join public.profiles p on p.id=bp.user_id
 where bp.battle_id=p_battle_id and bp.user_id=auth.uid();
 if v_team is null then raise exception 'Only match participants can use Power-Ups'; end if;

 select * into v_p from public.live_battle_powerups
 where id=p_powerup_id and enabled;
 if not found then raise exception 'Power-Up is unavailable'; end if;
 if v_level<v_p.min_participant_level then raise exception 'Participant level requirement not met'; end if;

 if exists (
   select 1 from public.live_battle_powerup_uses
   where battle_id=p_battle_id and actor_id=auth.uid()
     and powerup_id=p_powerup_id and created_at>now()-interval '60 seconds'
 ) then raise exception 'Power-Up is on cooldown'; end if;

 if exists (
   select 1 from public.live_battle_powerup_effects
   where battle_id=p_battle_id and target_team=v_team
     and effect_type='opponent_stun' and consumed_at is null and expires_at>now()
 ) then raise exception 'Your team is stunned and cannot activate Power-Ups yet'; end if;

 v_target_team := case when v_team='a' then 'b' else 'a' end;
 if v_p.effect_type='score_bonus' then
   v_points:=v_p.points_bonus;
   update public.live_battles set
     team_a_score=team_a_score+case when v_team='a' then v_points else 0 end,
     team_b_score=team_b_score+case when v_team='b' then v_points else 0 end,
     last_event_sequence=last_event_sequence+1
   where id=p_battle_id returning last_event_sequence into v_seq;
   update public.live_battle_participants
   set individual_score=individual_score+v_points
   where battle_id=p_battle_id and user_id=auth.uid();
 elsif v_p.effect_type='team_shield' then
   insert into public.live_battle_powerup_effects
    (battle_id,powerup_id,actor_id,team,target_team,effect_type,expires_at)
   values (p_battle_id,p_powerup_id,auth.uid(),v_team,v_team,'team_shield',now()+make_interval(secs=>v_p.duration_seconds))
   returning id into v_effect;
   update public.live_battles set last_event_sequence=last_event_sequence+1
   where id=p_battle_id returning last_event_sequence into v_seq;
 elsif v_p.effect_type='opponent_stun' then
   update public.live_battle_powerup_effects
   set consumed_at=now()
   where battle_id=p_battle_id and target_team=v_target_team
     and effect_type='team_shield' and consumed_at is null and expires_at>now();
   if found then
     v_effect_result:='blocked_by_magic_mist';
   else
     insert into public.live_battle_powerup_effects
      (battle_id,powerup_id,actor_id,team,target_team,effect_type,expires_at)
     values (p_battle_id,p_powerup_id,auth.uid(),v_team,v_target_team,'opponent_stun',now()+make_interval(secs=>v_p.duration_seconds))
     returning id into v_effect;
   end if;
   update public.live_battles set last_event_sequence=last_event_sequence+1
   where id=p_battle_id returning last_event_sequence into v_seq;
 elsif v_p.effect_type='time_extension' then
   if v_b.time_extensions_used>=3 then raise exception 'This match has used all three time extensions'; end if;
   update public.live_battles set
     ends_at=coalesce(ends_at,now())+interval '10 seconds',
     time_extensions_used=time_extensions_used+1,
     last_event_sequence=last_event_sequence+1
   where id=p_battle_id returning last_event_sequence into v_seq;
   v_seconds:=10;
 end if;

 insert into public.live_battle_powerup_uses(battle_id,powerup_id,actor_id,team,points_awarded)
 values(p_battle_id,p_powerup_id,auth.uid(),v_team,greatest(v_points,1))
 returning id into v_use;

 insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
 values(p_battle_id,v_seq,'powerup_used',auth.uid(),
   jsonb_build_object('powerup_id',p_powerup_id,'team',v_team,'target_team',v_target_team,
     'points',v_points,'seconds_added',v_seconds,'effect',v_effect_result,'effect_id',v_effect,'use_id',v_use));

 return jsonb_build_object('use_id',v_use,'points_awarded',v_points,
   'seconds_added',v_seconds,'team',v_team,'target_team',v_target_team,
   'effect',v_effect_result,'effect_id',v_effect);
end;
$$;

grant execute on function public.use_tikora_live_battle_powerup(uuid,text) to authenticated;
revoke all on function public.use_tikora_live_battle_powerup(uuid,text) from public,anon;
