-- Harden the independent Co-Host and Multi-Guest LIVE participation systems.
-- Apply after Tikora migrations 001–017.
-- Co-Host composition applies only to the host/co-host roster; guests remain separate.

alter table tikora.live_rooms
  add column if not exists cohost_enabled boolean not null default true,
  add column if not exists multi_guest_layout text not null default 'Fluid Grid'
    check (multi_guest_layout in ('Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight'));

 
-- Invitation RPCs are the only authenticated path for adding or changing
-- Co-Host membership. Prevent direct client inserts/updates from bypassing
-- invitation acceptance and the server-side capacity checks.
drop policy if exists "only room hosts can add live participants" on tikora.live_participants;
create policy "users can only create their own host participant row"
on tikora.live_participants for insert to authenticated
with check (
  auth.uid() = user_id
  and role = 'host'
  and exists (
    select 1 from tikora.live_rooms r
    where r.id = room_id and r.host_id = auth.uid()
  )
);

drop policy if exists "only room hosts may change participant roles" on tikora.live_participants;
create policy "direct participant role updates are disabled"
on tikora.live_participants for update to authenticated
using (false)
with check (false);

create or replace function tikora.set_tikora_multi_guest_settings(
  p_room_id uuid,
  p_enabled boolean,
  p_limit integer
)
returns jsonb
language plpgsql
security definer
set search_path = tikora
set row_security = off
as $$
declare
  v_host_id uuid;
  v_guests integer;
  v_pending integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_limit < 1 or p_limit > 8 then
    raise exception 'Multi-Guest capacity must be between 1 and 8';
  end if;

  select host_id into v_host_id
  from tikora.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can change Multi-Guest settings';
  end if;

  select count(*) into v_guests
  from tikora.live_guest_participants
  where room_id = p_room_id;

  select count(*) into v_pending
  from tikora.live_guest_invitations
  where room_id = p_room_id
    and status = 'pending'
    and expires_at > now();

  if p_limit < v_guests + v_pending then
    raise exception 'Capacity cannot be lower than the current guest roster plus pending invitations';
  end if;

  update tikora.live_rooms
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

revoke all on function tikora.set_tikora_multi_guest_settings(uuid,boolean,integer) from public, anon;
grant execute on function tikora.set_tikora_multi_guest_settings(uuid,boolean,integer) to authenticated;


-- All paths that add a co-host, including direct authenticated inserts, obey
-- the selected two-, three- or four-host composition.
create or replace function tikora.enforce_tikora_cohost_capacity()
returns trigger
language plpgsql
security definer
set search_path = tikora
set row_security = off
as $$
declare
  v_format text;
  v_max_hosts integer;
  v_existing_hosts integer;
begin
  if new.role <> 'co_host' then return new; end if;

  select cohost_format into v_format
  from tikora.live_rooms
  where id = new.room_id
  for update;

  if v_format is null then raise exception 'LIVE room not found'; end if;

  v_max_hosts := case v_format
    when 'Duo' then 2
    when 'Trio' then 3
    when 'Squad' then 4
    when 'Team 2v2' then 4
    else 2
  end;

  select count(*) into v_existing_hosts
  from tikora.live_participants
  where room_id = new.room_id
    and user_id <> new.user_id
    and role in ('host','co_host');

  if v_existing_hosts >= v_max_hosts then
    raise exception 'The selected Co-Host composition is full';
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_cohost_capacity_guard on tikora.live_participants;
create trigger tikora_cohost_capacity_guard
before insert or update on tikora.live_participants
for each row execute function tikora.enforce_tikora_cohost_capacity();

revoke all on function tikora.enforce_tikora_cohost_capacity() from public, anon, authenticated;


-- Do not allow the host to shrink a composition below the current host roster.
create or replace function tikora.enforce_tikora_cohost_format_capacity()
returns trigger
language plpgsql
security definer
set search_path = tikora
set row_security = off
as $$
declare
  v_max_hosts integer;
  v_existing_hosts integer;
  v_pending_invites integer;
begin
  if new.cohost_format is not distinct from old.cohost_format then return new; end if;

  v_max_hosts := case new.cohost_format
    when 'Duo' then 2
    when 'Trio' then 3
    when 'Squad' then 4
    when 'Team 2v2' then 4
    else 2
  end;

  select count(*) into v_existing_hosts
  from tikora.live_participants
  where room_id = new.id and role in ('host','co_host');

  select count(*) into v_pending_invites
  from tikora.live_invitations
  where room_id = new.id and status = 'pending' and expires_at > now();

  if v_existing_hosts + v_pending_invites > v_max_hosts then
    raise exception 'Remove extra co-hosts or resolve pending invitations before selecting this composition';
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_cohost_format_capacity_guard on tikora.live_rooms;
create trigger tikora_cohost_format_capacity_guard
before update of cohost_format on tikora.live_rooms
for each row execute function tikora.enforce_tikora_cohost_format_capacity();

revoke all on function tikora.enforce_tikora_cohost_format_capacity() from public, anon, authenticated;


-- Host-only Co-Host invitation flow. Multi-Guest participants are never accepted
-- into the Co-Host table, and a disabled Co-Host setting blocks new invitations.
create or replace function tikora.send_tikora_cohost_invitation(
  p_room_id uuid,
  p_invited_user uuid,
  p_team text default 'a'
)
returns uuid
language plpgsql
security definer
set search_path = tikora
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
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a co-host';
  end if;

  select host_id, cohost_format, cohost_enabled
    into v_host_id, v_format, v_enabled
  from tikora.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite co-hosts';
  end if;
  if not v_enabled then raise exception 'Co-Host invitations are disabled for this LIVE'; end if;

  if exists (
    select 1 from tikora.live_guest_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This creator is already a Multi-Guest participant';
  end if;

  if exists (
    select 1 from tikora.live_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This creator is already a host or co-host in this LIVE';
  end if;

  select id into v_invite_id
  from tikora.live_invitations
  where room_id = p_room_id
    and invited_user = p_invited_user
    and status = 'pending'
    and expires_at > now()
  limit 1;

  if v_invite_id is not null then
    update tikora.live_invitations
    set invited_by = auth.uid(),
        team = p_team,
        created_at = now(),
        expires_at = now() + interval '10 minutes'
    where id = v_invite_id;
    return v_invite_id;
  end if;

  update tikora.live_invitations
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
  from tikora.live_participants
  where room_id = p_room_id and role in ('host','co_host');

  select count(*) into v_pending_invites
  from tikora.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if v_current_hosts + v_pending_invites >= v_max_hosts then
    raise exception 'This Co-Host composition is full';
  end if;

  insert into tikora.live_invitations(room_id,invited_by,invited_user,team)
  values (p_room_id,auth.uid(),p_invited_user,p_team)
  returning id into v_invite_id;

  return v_invite_id;
end;
$$;

create or replace function tikora.respond_to_tikora_cohost_invitation(
  p_invitation_id uuid,
  p_accept boolean
)
returns jsonb
language plpgsql
security definer
set search_path = tikora
set row_security = off
as $$
declare
  v_invite tikora.live_invitations%rowtype;
  v_host_id uuid;
  v_format text;
  v_enabled boolean;
  v_max_hosts integer;
  v_current_hosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into v_invite
  from tikora.live_invitations
  where id = p_invitation_id and invited_user = auth.uid();

  if not found then raise exception 'Invitation not found'; end if;

  perform 1 from tikora.live_rooms
  where id = v_invite.room_id
  for update;

  select * into v_invite
  from tikora.live_invitations
  where id = p_invitation_id and invited_user = auth.uid()
  for update;

  if not found then raise exception 'Invitation not found'; end if;
  if v_invite.status <> 'pending' then raise exception 'Invitation is no longer pending'; end if;

  if v_invite.expires_at <= now() then
    update tikora.live_invitations
    set status = 'expired', responded_at = now()
    where id = p_invitation_id;
    return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'expired');
  end if;

  if not p_accept then
    update tikora.live_invitations
    set status = 'declined', responded_at = now()
    where id = p_invitation_id;
    return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'declined');
  end if;

  select host_id, cohost_format, cohost_enabled
    into v_host_id, v_format, v_enabled
  from tikora.live_rooms
  where id = v_invite.room_id and status = 'live';

  if v_host_id is null or v_host_id <> v_invite.invited_by then
    raise exception 'LIVE room is no longer active';
  end if;
  if not v_enabled then raise exception 'Co-Host invitations are disabled for this LIVE'; end if;

  if exists (
    select 1 from tikora.live_guest_participants
    where room_id = v_invite.room_id and user_id = auth.uid()
  ) then
    raise exception 'Leave Multi-Guest participation before joining as a co-host';
  end if;

  v_max_hosts := case v_format
    when 'Duo' then 2
    when 'Trio' then 3
    when 'Squad' then 4
    when 'Team 2v2' then 4
    else 2
  end;

  select count(*) into v_current_hosts
  from tikora.live_participants
  where room_id = v_invite.room_id and role in ('host','co_host');

  if v_current_hosts >= v_max_hosts then
    raise exception 'The selected Co-Host composition is full';
  end if;

  insert into tikora.live_participants(room_id,user_id,role,team)
  values (v_invite.room_id,auth.uid(),'co_host',v_invite.team)
  on conflict (room_id,user_id)
  do update set role = 'co_host', team = excluded.team;

  update tikora.live_invitations
  set status = 'accepted', responded_at = now()
  where id = p_invitation_id;

  return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'accepted');
end;
$$;

revoke all on function tikora.send_tikora_cohost_invitation(uuid,uuid,text) from public, anon;
revoke all on function tikora.respond_to_tikora_cohost_invitation(uuid,boolean) from public, anon;
grant execute on function tikora.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;
grant execute on function tikora.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;

-- Persist host composition and Team 2v2 assignments atomically.
create or replace function tikora.set_tikora_cohost_format(p_room_id uuid, p_cohost_format text)
returns jsonb language plpgsql security definer set search_path = tikora set row_security=off as $$
declare v_host_id uuid; v_current_hosts integer; v_pending_invites integer; v_max_hosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_cohost_format not in ('Duo','Trio','Squad','Team 2v2') then raise exception 'Invalid Co-host composition'; end if;
  select host_id into v_host_id from tikora.live_rooms where id=p_room_id and status='live' for update;
  if v_host_id is null or v_host_id<>auth.uid() then raise exception 'Only the LIVE host can change Co-host composition'; end if;
  v_max_hosts := case p_cohost_format when 'Duo' then 2 when 'Trio' then 3 else 4 end;
  select count(*) into v_current_hosts from tikora.live_participants where room_id=p_room_id and role in ('host','co_host');
  select count(*) into v_pending_invites from tikora.live_invitations where room_id=p_room_id and status='pending' and expires_at>now();
  if v_current_hosts+v_pending_invites>v_max_hosts then raise exception 'Remove extra Co-hosts or resolve pending invitations before choosing this composition'; end if;
  update tikora.live_rooms set cohost_format=p_cohost_format where id=p_room_id and host_id=auth.uid();
  if p_cohost_format='Team 2v2' then
    update tikora.live_participants set team='a' where room_id=p_room_id and role='host';
    with ranked_hosts as (select user_id,row_number() over(order by joined_at,user_id) as position from tikora.live_participants where room_id=p_room_id and role='co_host')
    update tikora.live_participants p set team=case when ranked_hosts.position=1 then 'a' else 'b' end from ranked_hosts where p.room_id=p_room_id and p.user_id=ranked_hosts.user_id;
    with ranked_pending as (select id,row_number() over(order by created_at,invited_user) as position from tikora.live_invitations where room_id=p_room_id and status='pending' and expires_at>now())
    update tikora.live_invitations i set team=case when v_current_hosts-1+ranked_pending.position<=1 then 'a' else 'b' end from ranked_pending where i.id=ranked_pending.id;
  end if;
  return jsonb_build_object('cohost_format',p_cohost_format,'max_hosts',v_max_hosts,'active_hosts',v_current_hosts,'pending_invitations',v_pending_invites);
end;
$$;
revoke all on function tikora.set_tikora_cohost_format(uuid,text) from public,anon;
grant execute on function tikora.set_tikora_cohost_format(uuid,text) to authenticated;

-- Permit a participant to choose their own battle team without allowing client-side role changes.
create or replace function tikora.set_tikora_live_participant_team(p_room_id uuid,p_team text)
returns boolean language plpgsql security definer set search_path = tikora set row_security=off as $$
declare v_role text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid battle team'; end if;
  select p.role into v_role from tikora.live_rooms r join tikora.live_participants p on p.room_id=r.id and p.user_id=auth.uid()
  where r.id=p_room_id and r.status='live';
  if v_role is null or v_role not in ('host','co_host') then raise exception 'Only a Host or Co-host can choose a battle team'; end if;
  update tikora.live_participants set team=p_team where room_id=p_room_id and user_id=auth.uid() and role in ('host','co_host');
  return true;
end;
$$;
revoke all on function tikora.set_tikora_live_participant_team(uuid,text) from public,anon;
grant execute on function tikora.set_tikora_live_participant_team(uuid,text) to authenticated;
