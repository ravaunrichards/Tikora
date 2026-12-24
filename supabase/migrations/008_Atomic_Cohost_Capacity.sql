-- Serialize co-host invitation reservations and acceptance against the room row.
-- This closes the race where multiple pending invitations could overfill a room.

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
  v_max_hosts integer;
  v_current_hosts integer;
  v_pending_invites integer;
  v_invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  if p_invited_user = auth.uid() then raise exception 'You cannot invite yourself'; end if;

  -- All capacity-changing operations lock the same room row first.
  select host_id, cohost_format into v_host_id, v_format
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the live host can invite co-hosts';
  end if;

  if exists (
    select 1 from public.live_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This user is already in the LIVE room';
  end if;

  v_max_hosts := case v_format
    when 'Duo' then 2
    when 'Trio' then 3
    when 'Squad' then 4
    when 'Team 2v2' then 4
    else 4
  end;

  select count(*) into v_current_hosts
  from public.live_participants
  where room_id = p_room_id;

  -- Re-sending an existing pending invitation does not reserve a second slot.
  select count(*) into v_pending_invites
  from public.live_invitations
  where room_id = p_room_id
    and status = 'pending'
    and expires_at > now()
    and invited_user <> p_invited_user;

  if v_current_hosts + v_pending_invites >= v_max_hosts then
    raise exception 'This co-host arrangement is full';
  end if;

  insert into public.live_invitations(room_id,invited_by,invited_user,team)
  values (p_room_id,auth.uid(),p_invited_user,p_team)
  on conflict (room_id,invited_user) where status = 'pending'
  do update set invited_by = excluded.invited_by,
    team = excluded.team,
    created_at = now(),
    expires_at = now() + interval '10 minutes'
  returning id into v_invite_id;

  return v_invite_id;
end;
$$;

create or replace function public.respond_to_tikora_cohost_invitation(
  p_invitation_id uuid,
  p_accept boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_room_id uuid;
  v_room_status text;
  v_format text;
  v_max_hosts integer;
  v_current_hosts integer;
  v_pending_invites integer;
  v_invite public.live_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  -- Discover the room, then lock it before locking the invitation. This keeps
  -- lock ordering consistent with send_tikora_cohost_invitation().
  select room_id into v_room_id
  from public.live_invitations
  where id = p_invitation_id and invited_user = auth.uid();

  if v_room_id is null then raise exception 'Invitation not found'; end if;

  select status, cohost_format into v_room_status, v_format
  from public.live_rooms
  where id = v_room_id
  for update;

  select * into v_invite
  from public.live_invitations
  where id = p_invitation_id
    and invited_user = auth.uid()
  for update;

  if not found then raise exception 'Invitation not found'; end if;
  if v_invite.status <> 'pending' then
    raise exception 'Invitation is no longer pending';
  end if;

  if v_invite.expires_at <= now() then
    update public.live_invitations
    set status = 'expired', responded_at = now()
    where id = p_invitation_id;

    -- Return instead of raising: raising would roll back the expiry update.
    return jsonb_build_object(
      'invitation_id', p_invitation_id,
      'status', 'expired'
    );
  end if;

  if not p_accept then
    update public.live_invitations
    set status = 'declined', responded_at = now()
    where id = p_invitation_id;

    return jsonb_build_object(
      'invitation_id', p_invitation_id,
      'status', 'declined'
    );
  end if;

  if v_room_status is distinct from 'live' then
    update public.live_invitations
    set status = 'cancelled', responded_at = now()
    where id = p_invitation_id;

    return jsonb_build_object(
      'invitation_id', p_invitation_id,
      'status', 'room_ended'
    );
  end if;

  v_max_hosts := case v_format
    when 'Duo' then 2
    when 'Trio' then 3
    when 'Squad' then 4
    when 'Team 2v2' then 4
    else 4
  end;

  if not exists (
    select 1 from public.live_participants
    where room_id = v_room_id and user_id = auth.uid()
  ) then
    select count(*) into v_current_hosts
    from public.live_participants
    where room_id = v_room_id;

    select count(*) into v_pending_invites
    from public.live_invitations
    where room_id = v_room_id
      and status = 'pending'
      and expires_at > now()
      and id <> p_invitation_id;

    -- Pending invitations reserve capacity, so accepting one cannot steal
    -- a slot already promised to another invitee.
    if v_current_hosts + v_pending_invites >= v_max_hosts then
      update public.live_invitations
      set status = 'cancelled', responded_at = now()
      where id = p_invitation_id;

      return jsonb_build_object(
        'invitation_id', p_invitation_id,
        'status', 'capacity_reached'
      );
    end if;
  end if;

  insert into public.live_participants(room_id,user_id,role,team)
  values (v_room_id,auth.uid(),'co_host',v_invite.team)
  on conflict (room_id,user_id)
  do update set role = 'co_host', team = excluded.team;

  update public.live_invitations
  set status = 'accepted', responded_at = now()
  where id = p_invitation_id;

  return jsonb_build_object(
    'invitation_id', p_invitation_id,
    'status', 'accepted'
  );
end;
$$;

grant execute on function public.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;
grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;
