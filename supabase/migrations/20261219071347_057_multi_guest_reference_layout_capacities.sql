-- Align LIVE Multi-Guest room capacity and per-layout seat enforcement with the nine permanent reference images.
-- Side by Side is the largest layout (2 wide panels plus 8 compact seats), so the room-wide
-- guest capacity must permit 10 participants while each selected layout still enforces its own maximum.

alter table public.live_rooms
  alter column multi_guest_limit set default 10;

alter table public.live_rooms
  drop constraint if exists live_rooms_multi_guest_limit_check;

alter table public.live_rooms
  add constraint live_rooms_multi_guest_limit_check
  check (multi_guest_limit between 1 and 10);

create or replace function public.set_tikora_multi_guest_settings(
  p_room_id uuid,
  p_enabled boolean,
  p_limit integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_guests integer;
  v_pending integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 10 then
    raise exception 'Multi-Guest capacity must be between 1 and 10';
  end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can change Multi-Guest settings';
  end if;

  select count(*) into v_guests
  from public.live_guest_participants
  where room_id = p_room_id;

  select count(*) into v_pending
  from public.live_guest_invitations
  where room_id = p_room_id
    and status = 'pending'
    and expires_at > now();

  if p_limit < v_guests + v_pending then
    raise exception 'Capacity cannot be lower than the current guest roster plus pending invitations';
  end if;

  update public.live_rooms
  set multi_guest_enabled = p_enabled,
      multi_guest_limit = p_limit
  where id = p_room_id;

  return jsonb_build_object(
    'enabled', p_enabled,
    'capacity', p_limit,
    'active_guests', v_guests,
    'pending_invitations', v_pending
  );
end;
$$;

revoke all on function public.set_tikora_multi_guest_settings(uuid,boolean,integer) from public, anon;
grant execute on function public.set_tikora_multi_guest_settings(uuid,boolean,integer) to authenticated;

create or replace function public.set_tikora_multi_guest_layout_settings(p_room_id uuid,p_layout text,p_settings jsonb)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  v_host_id uuid; v_current_layout text; v_existing jsonb; v_global_limit integer;
  v_capacity integer; v_active integer; v_pending integer; v_max integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_layout is null or p_layout not in ('Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight') then
    raise exception 'Unknown Multi-Guest layout';
  end if;
  if p_settings is null or jsonb_typeof(p_settings) is distinct from 'object'
    or jsonb_typeof(p_settings->'seatCapacity') is distinct from 'number'
    or (p_settings->>'seatCapacity') !~ '^[0-9]+$'
    or jsonb_typeof(p_settings->'seatsLocked') is distinct from 'boolean'
    or jsonb_typeof(p_settings->'showParticipantNames') is distinct from 'boolean'
    or jsonb_typeof(p_settings->'circularAudioSeats') is distinct from 'boolean' then
    raise exception 'Invalid guest-seat layout settings';
  end if;
  select host_id,multi_guest_layout,multi_guest_layout_settings,multi_guest_limit
    into v_host_id,v_current_layout,v_existing,v_global_limit
    from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host_id is null or v_host_id<>auth.uid() then
    raise exception 'Only the LIVE host can change guest-seat settings';
  end if;
  v_max := least(case p_layout
    when 'Side by Side' then 10
    when 'Fixed Grid' then 9
    when 'Fluid Grid' then 3
    when 'Fixed Panel' then 4
    when 'Fluid Panel' then 3
    when 'Full Screen' then 1
    when 'Roundtable 1' then 9
    when 'Roundtable 2' then 9
    when 'Spotlight' then 9
    else 1 end,v_global_limit);
  v_capacity := (p_settings->>'seatCapacity')::integer;
  if v_capacity < 1 or v_capacity > v_max then
    raise exception 'Seat capacity is outside the selected layout or LIVE guest limit';
  end if;
  if p_layout=v_current_layout then
    select count(*) into v_active from public.live_guest_participants where room_id=p_room_id;
    select count(*) into v_pending from public.live_guest_invitations
      where room_id=p_room_id and status='pending' and expires_at>now();
    if v_capacity < v_active+v_pending then
      raise exception 'Seat capacity cannot be lower than joined guests plus pending invitations';
    end if;
  end if;
  update public.live_rooms
    set multi_guest_layout_settings=jsonb_set(coalesce(v_existing,'{}'::jsonb),array[p_layout],p_settings,true)
    where id=p_room_id and host_id=auth.uid();
  return jsonb_build_object('layout',p_layout,'settings',p_settings);
end;
$$;

create or replace function public.set_tikora_multi_guest_layout(p_room_id uuid,p_layout text)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  v_host_id uuid; v_settings jsonb; v_global_limit integer; v_capacity integer;
  v_active integer; v_pending integer; v_max integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_layout is null or p_layout not in ('Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight') then
    raise exception 'Unknown Multi-Guest layout';
  end if;
  select host_id,multi_guest_layout_settings,multi_guest_limit
    into v_host_id,v_settings,v_global_limit
    from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host_id is null or v_host_id<>auth.uid() then
    raise exception 'Only the LIVE host can change the Multi-Guest layout';
  end if;
  v_max := case p_layout
    when 'Side by Side' then 10
    when 'Fixed Grid' then 9
    when 'Fluid Grid' then 3
    when 'Fixed Panel' then 4
    when 'Fluid Panel' then 3
    when 'Full Screen' then 1
    when 'Roundtable 1' then 9
    when 'Roundtable 2' then 9
    when 'Spotlight' then 9
    else 1 end;
  v_capacity := least(v_global_limit,v_max,coalesce((v_settings->p_layout->>'seatCapacity')::integer,v_max));
  select count(*) into v_active from public.live_guest_participants where room_id=p_room_id;
  select count(*) into v_pending from public.live_guest_invitations
    where room_id=p_room_id and status='pending' and expires_at>now();
  if v_active+v_pending>v_capacity then
    raise exception 'This layout has fewer seats than the current guest roster and pending invitations';
  end if;
  update public.live_rooms set multi_guest_layout=p_layout where id=p_room_id and host_id=auth.uid();
  return jsonb_build_object('layout',p_layout,'capacity',v_capacity,'active_guests',v_active,'pending_invitations',v_pending);
end;
$$;

create or replace function public.enforce_tikora_multi_guest_seat_settings()
returns trigger language plpgsql security definer set search_path = '' set row_security = off as $$
declare
  v_layout text; v_settings jsonb; v_global_limit integer; v_capacity integer; v_max integer;
  v_active integer; v_pending integer; v_invitation_id uuid;
begin
  if TG_TABLE_NAME='live_guest_invitations' then
    if NEW.status<>'pending' then return NEW; end if;
    v_invitation_id:=NEW.id;
  else
    v_invitation_id:=NEW.invitation_id;
  end if;
  select multi_guest_layout,multi_guest_layout_settings,multi_guest_limit
    into v_layout,v_settings,v_global_limit
    from public.live_rooms where id=NEW.room_id and status='live' for update;
  if not found then raise exception 'LIVE room is no longer active'; end if;
  v_max:=case v_layout
    when 'Side by Side' then 10
    when 'Fixed Grid' then 9
    when 'Fluid Grid' then 3
    when 'Fixed Panel' then 4
    when 'Fluid Panel' then 3
    when 'Full Screen' then 1
    when 'Roundtable 1' then 9
    when 'Roundtable 2' then 9
    when 'Spotlight' then 9
    else 1 end;
  v_settings:=coalesce(v_settings->v_layout,'{}'::jsonb);
  v_capacity:=least(v_global_limit,v_max,coalesce((v_settings->>'seatCapacity')::integer,v_max));
  if coalesce((v_settings->>'seatsLocked')::boolean,false) then
    raise exception 'Guest seats are locked for the selected layout';
  end if;
  select count(*) into v_active from public.live_guest_participants where room_id=NEW.room_id;
  select count(*) into v_pending from public.live_guest_invitations
    where room_id=NEW.room_id and status='pending' and expires_at>now()
      and id<>coalesce(v_invitation_id,'00000000-0000-0000-0000-000000000000');
  if v_active+v_pending>=v_capacity then
    raise exception 'The selected Multi-Guest layout has reached its guest-seat capacity';
  end if;
  return NEW;
end;
$$;

drop trigger if exists enforce_tikora_guest_invitation_seat_settings on public.live_guest_invitations;
create trigger enforce_tikora_guest_invitation_seat_settings
before insert or update of status on public.live_guest_invitations
for each row execute function public.enforce_tikora_multi_guest_seat_settings();

drop trigger if exists enforce_tikora_guest_participant_seat_settings on public.live_guest_participants;
create trigger enforce_tikora_guest_participant_seat_settings
before insert on public.live_guest_participants
for each row execute function public.enforce_tikora_multi_guest_seat_settings();

revoke all on function public.set_tikora_multi_guest_layout_settings(uuid,text,jsonb) from public,anon;
revoke all on function public.set_tikora_multi_guest_layout(uuid,text) from public,anon;
revoke all on function public.enforce_tikora_multi_guest_seat_settings() from public,anon,authenticated;
grant execute on function public.set_tikora_multi_guest_layout_settings(uuid,text,jsonb) to authenticated;
grant execute on function public.set_tikora_multi_guest_layout(uuid,text) to authenticated;
