-- Individual LIVE matches must have exactly two independent hosts on opposing sides.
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
  select v_id,lp.room_id,lp.user_id,case when p_battle_type='individual' then 'b' else lp.team end
  from public.live_participants lp where lp.room_id=p_room_id and lp.role='co_host'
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
alter function public.create_tikora_live_match(uuid,text,integer,timestamptz) set search_path='';
