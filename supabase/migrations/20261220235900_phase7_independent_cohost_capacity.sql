-- Phase 7: Co-Host is an independent publisher composition, never a Multi-Guest seat.
-- Keep Multi-Guest limits scoped to guest invitations/participants only.

drop trigger if exists enforce_tikora_cohost_unified_seat_capacity on public.live_participants;

create or replace function public.enforce_tikora_multi_guest_seat_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_layout text;
  v_settings jsonb;
  v_global_limit integer;
  v_capacity integer;
  v_max integer;
  v_active integer;
  v_pending integer;
  v_invitation_id uuid;
begin
  if tg_table_name = 'live_guest_invitations' then
    if new.status <> 'pending' then return new; end if;
    v_invitation_id := new.id;
  elsif tg_table_name = 'live_guest_participants' then
    v_invitation_id := new.invitation_id;
  else
    return new;
  end if;

  select multi_guest_layout, multi_guest_layout_settings, multi_guest_limit
    into v_layout, v_settings, v_global_limit
    from public.live_rooms
    where id = new.room_id and status = 'live'
    for update;

  if not found then raise exception 'LIVE room is no longer active'; end if;

  v_max := case v_layout
    when 'Side by Side' then 10
    when 'Fixed Grid' then 9
    when 'Fluid Grid' then 3
    when 'Fixed Panel' then 4
    when 'Fluid Panel' then 3
    when 'Full Screen' then 1
    when 'Roundtable 1' then 8
    when 'Roundtable 2' then 9
    when 'Spotlight' then 9
    else 1
  end;

  v_settings := coalesce(v_settings -> v_layout, '{}'::jsonb);
  v_capacity := least(v_global_limit, v_max, coalesce((v_settings ->> 'seatCapacity')::integer, v_max));

  if coalesce((v_settings ->> 'seatsLocked')::boolean, false) then
    raise exception 'Guest seats are locked for the selected layout';
  end if;

  select count(*) into v_active
  from public.live_guest_participants
  where room_id = new.room_id;

  select count(*) into v_pending
  from public.live_guest_invitations
  where room_id = new.room_id
    and status = 'pending'
    and expires_at > now()
    and id <> coalesce(v_invitation_id, '00000000-0000-0000-0000-000000000000'::uuid);

  if v_active + v_pending >= greatest(v_capacity - 1, 0) then
    raise exception 'The selected Multi-Guest layout has reached its guest-seat capacity';
  end if;

  return new;
end;
$$;

create or replace function public.send_tikora_cohost_invitation(
  p_room_id uuid,
  p_invited_user uuid,
  p_team text default 'a'
)
returns uuid
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_format text;
  v_enabled boolean;
  v_max_hosts integer;
  v_current_hosts integer;
  v_pending_invites integer;
  v_invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team is null or p_team not in ('a', 'b') then raise exception 'Invalid team'; end if;
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a Co-Host';
  end if;

  select host_id, cohost_format, cohost_enabled
    into v_host_id, v_format, v_enabled
    from public.live_rooms
    where id = p_room_id and status = 'live'
    for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite Co-Hosts';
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
    raise exception 'This creator is already a host or Co-Host in this LIVE';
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
  where room_id = p_room_id and role in ('host', 'co_host');

  select count(*) into v_pending_invites
  from public.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if v_current_hosts + v_pending_invites >= v_max_hosts then
    raise exception 'This Co-Host composition is full';
  end if;

  insert into public.live_invitations(room_id, invited_by, invited_user, team)
  values (p_room_id, auth.uid(), p_invited_user, p_team)
  returning id into v_invite_id;

  return v_invite_id;
end;
$$;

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
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if p_enabled and p_limit - 1 < v_guests + v_pending then
    raise exception 'Multi-Guest capacity cannot be lower than its active guests and pending guest invitations';
  end if;

  update public.live_rooms
  set multi_guest_enabled = p_enabled,
      multi_guest_limit = p_limit
  where id = p_room_id;

  return jsonb_build_object(
    'enabled', p_enabled,
    'capacity', p_limit,
    'active_guests', v_guests,
    'pending_guest_invitations', v_pending
  );
end;
$$;

revoke all on function public.enforce_tikora_multi_guest_seat_settings() from public, anon, authenticated;
revoke all on function public.send_tikora_cohost_invitation(uuid, uuid, text) from public, anon;
revoke all on function public.set_tikora_multi_guest_settings(uuid, boolean, integer) from public, anon;
grant execute on function public.send_tikora_cohost_invitation(uuid, uuid, text) to authenticated;
grant execute on function public.set_tikora_multi_guest_settings(uuid, boolean, integer) to authenticated;
