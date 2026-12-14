-- Harden the independent Co-Host and Multi-Guest LIVE participation systems.
-- Co-Host composition applies only to the host/co-host roster; guests remain separate.

alter table public.live_rooms
  add column if not exists cohost_enabled boolean not null default true,
  add column if not exists multi_guest_layout text not null default 'Fluid Grid'
    check (multi_guest_layout in ('Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight'));

 
-- Invitation RPCs are the only authenticated path for adding or changing
-- Co-Host membership. Prevent direct client inserts/updates from bypassing
-- invitation acceptance and the server-side capacity checks.
drop policy if exists "only room hosts can add live participants" on public.live_participants;
create policy "users can only create their own host participant row"
on public.live_participants for insert to authenticated
with check (
  auth.uid() = user_id
  and role = 'host'
  and exists (
    select 1 from public.live_rooms r
    where r.id = room_id and r.host_id = auth.uid()
  )
);

drop policy if exists "only room hosts may change participant roles" on public.live_participants;
create policy "direct participant role updates are disabled"
on public.live_participants for update to authenticated
using (false)
with check (false);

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
  if p_limit < 1 or p_limit > 8 then
    raise exception 'Multi-Guest capacity must be between 1 and 8';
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


-- All paths that add a co-host, including direct authenticated inserts, obey
-- the selected two-, three- or four-host composition.
create or replace function public.enforce_tikora_cohost_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_format text;
  v_max_hosts integer;
  v_existing_hosts integer;
begin
  if new.role <> 'co_host' then return new; end if;

  select cohost_format into v_format
  from public.live_rooms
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
  from public.live_participants
  where room_id = new.room_id
    and user_id <> new.user_id
    and role in ('host','co_host');

  if v_existing_hosts >= v_max_hosts then
    raise exception 'The selected Co-Host composition is full';
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_cohost_capacity_guard on public.live_participants;
create trigger tikora_cohost_capacity_guard
before insert or update on public.live_participants
for each row execute function public.enforce_tikora_cohost_capacity();

revoke all on function public.enforce_tikora_cohost_capacity() from public, anon, authenticated;


-- Do not allow the host to shrink a composition below the current host roster.
create or replace function public.enforce_tikora_cohost_format_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_max_hosts integer;
  v_existing_hosts integer;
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
  from public.live_participants
  where room_id = new.id and role in ('host','co_host');

  if v_existing_hosts > v_max_hosts then
    raise exception 'Remove extra co-hosts before selecting this smaller composition';
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_cohost_format_capacity_guard on public.live_rooms;
create trigger tikora_cohost_format_capacity_guard
before update of cohost_format on public.live_rooms
for each row execute function public.enforce_tikora_cohost_format_capacity();

revoke all on function public.enforce_tikora_cohost_format_capacity() from public, anon, authenticated;


-- Host-only Co-Host invitation flow. Multi-Guest participants are never accepted
-- into the Co-Host table, and a disabled Co-Host setting blocks new invitations.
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
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a co-host';
  end if;

  select host_id, cohost_format, cohost_enabled
    into v_host_id, v_format, v_enabled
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

  insert into public.live_invitations(room_id,invited_by,invited_user,team)
  values (p_room_id,auth.uid(),p_invited_user,p_team)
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
  v_invite public.live_invitations%rowtype;
  v_host_id uuid;
  v_format text;
  v_enabled boolean;
  v_max_hosts integer;
  v_current_hosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into v_invite
  from public.live_invitations
  where id = p_invitation_id and invited_user = auth.uid();

  if not found then raise exception 'Invitation not found'; end if;

  perform 1 from public.live_rooms
  where id = v_invite.room_id
  for update;

  select * into v_invite
  from public.live_invitations
  where id = p_invitation_id and invited_user = auth.uid()
  for update;

  if not found then raise exception 'Invitation not found'; end if;
  if v_invite.status <> 'pending' then raise exception 'Invitation is no longer pending'; end if;

  if v_invite.expires_at <= now() then
    update public.live_invitations
    set status = 'expired', responded_at = now()
    where id = p_invitation_id;
    return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'expired');
  end if;

  if not p_accept then
    update public.live_invitations
    set status = 'declined', responded_at = now()
    where id = p_invitation_id;
    return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'declined');
  end if;

  select host_id, cohost_format, cohost_enabled
    into v_host_id, v_format, v_enabled
  from public.live_rooms
  where id = v_invite.room_id and status = 'live';

  if v_host_id is null or v_host_id <> v_invite.invited_by then
    raise exception 'LIVE room is no longer active';
  end if;
  if not v_enabled then raise exception 'Co-Host invitations are disabled for this LIVE'; end if;

  if exists (
    select 1 from public.live_guest_participants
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
  from public.live_participants
  where room_id = v_invite.room_id and role in ('host','co_host');

  if v_current_hosts >= v_max_hosts then
    raise exception 'The selected Co-Host composition is full';
  end if;

  insert into public.live_participants(room_id,user_id,role,team)
  values (v_invite.room_id,auth.uid(),'co_host',v_invite.team)
  on conflict (room_id,user_id)
  do update set role = 'co_host', team = excluded.team;

  update public.live_invitations
  set status = 'accepted', responded_at = now()
  where id = p_invitation_id;

  return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'accepted');
end;
$$;

revoke all on function public.send_tikora_cohost_invitation(uuid,uuid,text) from public, anon;
revoke all on function public.respond_to_tikora_cohost_invitation(uuid,boolean) from public, anon;
grant execute on function public.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;
grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;
