-- Only independent active LIVE co-hosts may be invited to or accept a match.
create or replace function public.invite_tikora_live_match_participant(
  p_battle_id uuid,p_invitee_id uuid,p_team text default 'b'
) returns uuid
language plpgsql security definer
set search_path=''
set row_security=off
as $$
declare v_room uuid; v_host uuid; v_status text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  select b.room_id,r.host_id,b.status into v_room,v_host,v_status
  from public.live_battles b join public.live_rooms r on r.id=b.room_id where b.id=p_battle_id for update of b;
  if v_room is null or v_host<>auth.uid() then raise exception 'Only the LIVE host can invite participants'; end if;
  if v_status not in ('scheduled','active') then raise exception 'Match is not accepting invitations'; end if;
  if p_invitee_id=auth.uid() then raise exception 'You cannot invite yourself'; end if;
  if not exists(select 1 from public.live_participants where room_id=v_room and user_id=p_invitee_id and role='co_host') then
    raise exception 'Invitee must be an active independent LIVE co-host';
  end if;
  insert into public.live_battle_invitations(battle_id,room_id,inviter_id,invitee_id,team)
  values(p_battle_id,v_room,auth.uid(),p_invitee_id,p_team)
  on conflict(battle_id,invitee_id) do update set inviter_id=excluded.inviter_id,team=excluded.team,
    status='pending',expires_at=now()+interval '2 minutes',responded_at=null
  returning id into v_id;
  return v_id;
end;
$$;
alter function public.invite_tikora_live_match_participant(uuid,uuid,text) set search_path='';

create or replace function public.respond_tikora_live_match_invitation(p_invitation_id uuid,p_accept boolean)
returns jsonb
language plpgsql security definer
set search_path=''
set row_security=off
as $$
declare v_inv public.live_battle_invitations%rowtype; v_type text; v_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_inv from public.live_battle_invitations where id=p_invitation_id and invitee_id=auth.uid() for update;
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
    values(v_inv.battle_id,v_inv.room_id,auth.uid(),v_inv.team) on conflict(battle_id,user_id) do nothing;
  end if;
  update public.live_battle_invitations set status=case when p_accept then 'accepted' else 'declined' end,responded_at=now()
  where id=p_invitation_id;
  return jsonb_build_object('battle_id',v_inv.battle_id,'status',case when p_accept then 'accepted' else 'declined' end);
end;
$$;
alter function public.respond_tikora_live_match_invitation(uuid,boolean) set search_path='';
