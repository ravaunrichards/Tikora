-- Separate host moderation and Co-host departure from the Multi-Guest participation system.
-- The existing live_participants table remains the only source of Co-host membership.

comment on column public.live_rooms.layout is
  'Multi-Guest participant stage layout. Co-host host composition is stored independently in cohost_format.';

-- Count the room owner in every composition, and re-check capacity when invitations are accepted.
create or replace function public.set_tikora_cohost_format(p_room_id uuid, p_cohost_format text)
returns boolean language plpgsql security definer set search_path = public set row_security = off as $$
declare
  v_host_id uuid;
  v_current_cohosts integer;
  v_pending_invites integer;
  v_max_hosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_cohost_format is null or p_cohost_format not in ('Duo','Trio','Squad','Team 2v2') then raise exception 'Invalid Co-host composition'; end if;
  select host_id into v_host_id from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host_id is null or v_host_id <> auth.uid() then raise exception 'Only the LIVE host can change Co-host composition'; end if;
  v_max_hosts := case p_cohost_format when 'Duo' then 2 when 'Trio' then 3 else 4 end;
  select count(*) into v_current_cohosts from public.live_participants where room_id=p_room_id and role='co_host';
  select count(*) into v_pending_invites from public.live_invitations where room_id=p_room_id and status='pending' and expires_at>now();
  if 1+v_current_cohosts+v_pending_invites > v_max_hosts then
    raise exception 'Remove extra Co-hosts or cancel pending invitations before choosing this composition';
  end if;
  update public.live_rooms set cohost_format=p_cohost_format where id=p_room_id and host_id=auth.uid();
  if p_cohost_format='Team 2v2' then
    update public.live_participants set team='a' where room_id=p_room_id and role='host';
    with ranked_cohosts as (
      select user_id,row_number() over(order by joined_at,user_id) as host_position
      from public.live_participants where room_id=p_room_id and role='co_host'
    )
    update public.live_participants p set team=case when ranked_cohosts.host_position=1 then 'a' else 'b' end
    from ranked_cohosts where p.room_id=p_room_id and p.user_id=ranked_cohosts.user_id;
    with ranked_pending as (
      select id,row_number() over(order by created_at,invited_user) as invite_position
      from public.live_invitations where room_id=p_room_id and status='pending' and expires_at>now()
    )
    update public.live_invitations i
    set team=case when v_current_cohosts+ranked_pending.invite_position<=1 then 'a' else 'b' end
    from ranked_pending where i.id=ranked_pending.id;
  end if;
  return true;
end;
$$;
revoke all on function public.set_tikora_cohost_format(uuid,text) from public,anon;
grant execute on function public.set_tikora_cohost_format(uuid,text) to authenticated;

create or replace function public.send_tikora_cohost_invitation(p_room_id uuid,p_invited_user uuid,p_team text default 'a')
returns uuid language plpgsql security definer set search_path=public set row_security=off as $$
declare
  v_host_id uuid;
  v_format text;
  v_max_hosts integer;
  v_current_cohosts integer;
  v_pending_invites integer;
  v_invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team is null or p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  if p_invited_user is null or p_invited_user=auth.uid() then raise exception 'Choose another creator to invite as a Co-host'; end if;
  select host_id,cohost_format into v_host_id,v_format from public.live_rooms where id=p_room_id and status='live' for update;
  if v_host_id is null or v_host_id<>auth.uid() then raise exception 'Only the LIVE host can invite Co-hosts'; end if;
  if exists(select 1 from public.live_guest_participants g where g.room_id=p_room_id and g.user_id=p_invited_user) then
    raise exception 'This creator is already a Multi-Guest participant';
  end if;
  if exists(select 1 from public.live_participants p where p.room_id=p_room_id and p.user_id=p_invited_user) then
    raise exception 'This creator is already a Host or Co-host in this LIVE';
  end if;
  v_max_hosts := case v_format when 'Duo' then 2 when 'Trio' then 3 else 4 end;
  select id into v_invite_id from public.live_invitations
  where room_id=p_room_id and invited_user=p_invited_user and status='pending' and expires_at>now() limit 1;
  if v_invite_id is not null then
    update public.live_invitations set invited_by=auth.uid(),team=p_team,created_at=now(),expires_at=now()+interval '10 minutes'
    where id=v_invite_id;
    return v_invite_id;
  end if;
  update public.live_invitations set status='expired',responded_at=now()
  where room_id=p_room_id and status='pending' and expires_at<=now();
  select count(*) into v_current_cohosts from public.live_participants where room_id=p_room_id and role='co_host';
  select count(*) into v_pending_invites from public.live_invitations where room_id=p_room_id and status='pending' and expires_at>now();
  if v_current_cohosts+v_pending_invites>=v_max_hosts-1 then raise exception 'This Co-host composition is full'; end if;
  insert into public.live_invitations(room_id,invited_by,invited_user,team) values(p_room_id,auth.uid(),p_invited_user,p_team) returning id into v_invite_id;
  return v_invite_id;
end;
$$;
revoke all on function public.send_tikora_cohost_invitation(uuid,uuid,text) from public,anon;
grant execute on function public.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;

create or replace function public.respond_to_tikora_cohost_invitation(p_invitation_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path=public set row_security=off as $$
declare
  v_invite public.live_invitations%rowtype;
  v_host_id uuid;
  v_format text;
  v_max_hosts integer;
  v_current_cohosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_invite from public.live_invitations where id=p_invitation_id and invited_user=auth.uid();
  if not found then raise exception 'Invitation not found'; end if;
  perform 1 from public.live_rooms where id=v_invite.room_id for update;
  select * into v_invite from public.live_invitations where id=p_invitation_id and invited_user=auth.uid() for update;
  if not found then raise exception 'Invitation not found'; end if;
  if v_invite.status<>'pending' then raise exception 'Invitation is no longer pending'; end if;
  if v_invite.expires_at<=now() then
    update public.live_invitations set status='expired',responded_at=now() where id=p_invitation_id;
    return jsonb_build_object('invitation_id',p_invitation_id,'status','expired');
  end if;
  if p_accept then
    select host_id,cohost_format into v_host_id,v_format from public.live_rooms where id=v_invite.room_id and status='live';
    if v_host_id is null then raise exception 'LIVE room is no longer active'; end if;
    if v_host_id=auth.uid() then raise exception 'You are already hosting this LIVE'; end if;
    if exists(select 1 from public.live_guest_participants g where g.room_id=v_invite.room_id and g.user_id=auth.uid()) then
      raise exception 'Leave the Multi-Guest seat before joining as a Co-host';
    end if;
    if exists(select 1 from public.live_participants p where p.room_id=v_invite.room_id and p.user_id=auth.uid()) then
      raise exception 'You are already a Host or Co-host in this LIVE';
    end if;
    v_max_hosts := case v_format when 'Duo' then 2 when 'Trio' then 3 else 4 end;
    select count(*) into v_current_cohosts from public.live_participants where room_id=v_invite.room_id and role='co_host';
    if v_current_cohosts>=v_max_hosts-1 then raise exception 'This Co-host composition is now full'; end if;
    insert into public.live_participants(room_id,user_id,role,team) values(v_invite.room_id,auth.uid(),'co_host',v_invite.team);
    update public.live_invitations set status='accepted',responded_at=now() where id=p_invitation_id;
  else
    update public.live_invitations set status='declined',responded_at=now() where id=p_invitation_id;
  end if;
  return jsonb_build_object('invitation_id',p_invitation_id,'status',case when p_accept then 'accepted' else 'declined' end);
end;
$$;
revoke all on function public.respond_to_tikora_cohost_invitation(uuid,boolean) from public,anon;
grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;

create or replace function public.leave_tikora_cohost_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_removed integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id
  for update;

  if not found then return false; end if;
  if v_host_id = auth.uid() then
    raise exception 'The LIVE host must end the room instead of leaving as a Co-host';
  end if;

  delete from public.live_participants
  where room_id = p_room_id
    and user_id = auth.uid()
    and role = 'co_host';
  get diagnostics v_removed = row_count;

  return v_removed > 0;
end;
$$;

create or replace function public.remove_tikora_live_cohost(
  p_room_id uuid,
  p_cohost_user uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_membership_removed integer := 0;
  v_invites_cancelled integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_cohost_user is null or p_cohost_user = auth.uid() then
    raise exception 'Choose another Co-host to remove';
  end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can remove a Co-host';
  end if;

  delete from public.live_participants
  where room_id = p_room_id
    and user_id = p_cohost_user
    and role = 'co_host';
  get diagnostics v_membership_removed = row_count;

  update public.live_invitations
  set status = 'cancelled', responded_at = now()
  where room_id = p_room_id
    and invited_user = p_cohost_user
    and status = 'pending';
  get diagnostics v_invites_cancelled = row_count;

  return v_membership_removed > 0 or v_invites_cancelled > 0;
end;
$$;

revoke all on function public.leave_tikora_cohost_room(uuid) from public, anon;
revoke all on function public.remove_tikora_live_cohost(uuid, uuid) from public, anon;
grant execute on function public.leave_tikora_cohost_room(uuid) to authenticated;
grant execute on function public.remove_tikora_live_cohost(uuid, uuid) to authenticated;
