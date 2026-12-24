-- Correct Roundtable 1 to nine seats in the current Co-Host-aware LIVE participation functions.
-- These definitions are taken from the verified production functions and preserve Co-Host/Multi-Guest enforcement.
begin;

CREATE OR REPLACE FUNCTION public.enforce_tikora_multi_guest_seat_settings()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET row_security TO 'off'
AS $function$
declare
  v_layout text; v_settings jsonb; v_global_limit integer; v_capacity integer; v_max integer;
  v_active integer; v_pending integer; v_cohosts integer; v_pending_cohosts integer; v_enabled boolean; v_invitation_id uuid;
begin
  if TG_TABLE_NAME='live_guest_invitations' then
    if NEW.status<>'pending' then return NEW; end if;
    v_invitation_id:=NEW.id;
  elsif TG_TABLE_NAME='live_guest_participants' then
    v_invitation_id:=NEW.invitation_id;
  elsif TG_TABLE_NAME='live_participants' then
    if NEW.role<>'co_host' or not v_enabled then return NEW; end if;
    v_invitation_id:=null;
  else
    return NEW;
  end if;
  select multi_guest_layout,multi_guest_layout_settings,multi_guest_limit,multi_guest_enabled
    into v_layout,v_settings,v_global_limit,v_enabled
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
  select count(*) into v_cohosts from public.live_participants where room_id=NEW.room_id and role='co_host';
  if TG_TABLE_NAME='live_participants' and TG_OP='UPDATE' and OLD.role='co_host' then
    v_cohosts:=greatest(v_cohosts-1,0);
  end if;
  select count(*) into v_pending_cohosts from public.live_invitations where room_id=NEW.room_id and status='pending' and expires_at>now();
  if v_active+v_pending+v_cohosts+v_pending_cohosts>=greatest(v_capacity-1,0) then
    raise exception 'The selected Multi-Guest layout has reached its guest-seat capacity';
  end if;
  return NEW;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.send_tikora_cohost_invitation(p_room_id uuid, p_invited_user uuid, p_team text DEFAULT 'a'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET row_security TO 'off'
AS $function$
declare
  v_host_id uuid;
  v_format text;
  v_enabled boolean;
  v_max_hosts integer;
  v_current_hosts integer;
  v_pending_invites integer;
  v_invite_id uuid; v_multi_guest_enabled boolean; v_global_limit integer; v_layout text; v_layout_settings jsonb; v_max_seats integer; v_active_guests integer; v_pending_guest_invites integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a co-host';
  end if;

  select host_id, cohost_format, cohost_enabled, multi_guest_enabled, multi_guest_limit, multi_guest_layout, multi_guest_layout_settings
    into v_host_id, v_format, v_enabled, v_multi_guest_enabled, v_global_limit, v_layout, v_layout_settings
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite co-hosts';
  end if;
  if not v_enabled then raise exception 'Co-Host invitations are disabled for this LIVE'; end if;

  if exists (
    select 1 from public.live_guest_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This creator is already a Multi-Guest participant';
  end if;

  if exists (
    select 1 from public.live_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This creator is already a host or co-host in this LIVE';
  end if;

  select id into v_invite_id
  from public.live_invitations
  where room_id = p_room_id
    and invited_user = p_invited_user
    and status = 'pending'
    and expires_at > now()
  limit 1;

  if v_invite_id is not null then
    update public.live_invitations
    set invited_by = auth.uid(),
        team = p_team,
        created_at = now(),
        expires_at = now() + interval '10 minutes'
    where id = v_invite_id;
    return v_invite_id;
  end if;

  update public.live_invitations
  set status = 'expired', responded_at = now()
  where room_id = p_room_id
    and status = 'pending'
    and expires_at <= now();

  v_max_hosts := case v_format
    when 'Duo' then 2
    when 'Trio' then 3
    when 'Squad' then 4
    when 'Team 2v2' then 4
    else 2
  end;

  select count(*) into v_current_hosts
  from public.live_participants
  where room_id = p_room_id and role in ('host','co_host');

  select count(*) into v_pending_invites
  from public.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if v_current_hosts + v_pending_invites >= v_max_hosts then
    raise exception 'This Co-Host composition is full';
  end if;

  if v_multi_guest_enabled then
    v_max_seats := least(v_global_limit, case v_layout
      when 'Side by Side' then 10 when 'Fixed Grid' then 9 when 'Fluid Grid' then 3
      when 'Fixed Panel' then 4 when 'Fluid Panel' then 3 when 'Full Screen' then 1
      when 'Roundtable 1' then 9 when 'Roundtable 2' then 9 when 'Spotlight' then 9 else 1 end,
      coalesce((v_layout_settings->v_layout->>'seatCapacity')::integer, case v_layout
        when 'Side by Side' then 10 when 'Fixed Grid' then 9 when 'Fluid Grid' then 3
        when 'Fixed Panel' then 4 when 'Fluid Panel' then 3 when 'Full Screen' then 1
        when 'Roundtable 1' then 9 when 'Roundtable 2' then 9 when 'Spotlight' then 9 else 1 end));
    select count(*) into v_active_guests from public.live_guest_participants where room_id=p_room_id;
    select count(*) into v_pending_guest_invites from public.live_guest_invitations where room_id=p_room_id and status='pending' and expires_at>now();
    if v_current_hosts + v_pending_invites + v_active_guests + v_pending_guest_invites >= v_max_seats then
      raise exception 'The selected Multi-Guest layout has no available seat for another Co-host';
    end if;
  end if;

  insert into public.live_invitations(room_id,invited_by,invited_user,team)
  values (p_room_id,auth.uid(),p_invited_user,p_team)
  returning id into v_invite_id;

  return v_invite_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_tikora_multi_guest_layout(p_room_id uuid, p_layout text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET row_security TO 'off'
AS $function$
declare
  v_host_id uuid; v_settings jsonb; v_global_limit integer; v_capacity integer;
  v_active integer; v_pending integer; v_cohosts integer; v_pending_cohosts integer; v_enabled boolean; v_max integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_layout is null or p_layout not in ('Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight') then
    raise exception 'Unknown Multi-Guest layout';
  end if;
  select host_id,multi_guest_layout_settings,multi_guest_limit,multi_guest_enabled
    into v_host_id,v_settings,v_global_limit,v_enabled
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
  select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role='co_host';
  select count(*) into v_pending_cohosts from public.live_invitations where room_id=p_room_id and status='pending' and expires_at>now();
  if v_enabled and v_active+v_pending+v_cohosts+v_pending_cohosts>greatest(v_capacity-1,0) then
    raise exception 'This layout has fewer seats than the current guest roster and pending invitations';
  end if;
  update public.live_rooms set multi_guest_layout=p_layout where id=p_room_id and host_id=auth.uid();
  return jsonb_build_object('layout',p_layout,'capacity',v_capacity,'active_guests',v_active,'pending_invitations',v_pending);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_tikora_multi_guest_layout_settings(p_room_id uuid, p_layout text, p_settings jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET row_security TO 'off'
AS $function$
declare
  v_host_id uuid; v_current_layout text; v_existing jsonb; v_global_limit integer;
  v_capacity integer; v_active integer; v_pending integer; v_cohosts integer; v_pending_cohosts integer; v_enabled boolean; v_max integer;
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
  select host_id,multi_guest_layout,multi_guest_layout_settings,multi_guest_limit,multi_guest_enabled
    into v_host_id,v_current_layout,v_existing,v_global_limit,v_enabled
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
    select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role='co_host';
    select count(*) into v_pending_cohosts from public.live_invitations where room_id=p_room_id and status='pending' and expires_at>now();
    if v_enabled and v_capacity - 1 < v_active+v_pending+v_cohosts+v_pending_cohosts then
      raise exception 'Seat capacity cannot be lower than joined guests plus pending invitations';
    end if;
  end if;
  update public.live_rooms
    set multi_guest_layout_settings=jsonb_set(coalesce(v_existing,'{}'::jsonb),array[p_layout],p_settings,true)
    where id=p_room_id and host_id=auth.uid();
  return jsonb_build_object('layout',p_layout,'settings',p_settings);
end;
$function$
;

commit;
