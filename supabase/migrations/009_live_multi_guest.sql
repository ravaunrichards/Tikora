-- Multi-Guest is a separate LIVE participation system from Co-host.
-- Guests are stored and invited independently so co-host composition limits remain unchanged.

alter table public.live_rooms
  add column if not exists multi_guest_enabled boolean not null default true,
  add column if not exists multi_guest_limit integer not null default 8
    check (multi_guest_limit between 1 and 8);

create table if not exists public.live_guest_invitations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  invited_user uuid not null references public.profiles(id) on delete cascade,
  room_name text not null,
  room_title text not null,
  room_mode text not null,
  room_audience text not null,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  responded_at timestamptz,
  check (invited_by <> invited_user)
);

create unique index if not exists one_pending_guest_invite_per_room_user
  on public.live_guest_invitations(room_id, invited_user)
  where status = 'pending';

create index if not exists live_guest_invites_inbox_idx
  on public.live_guest_invitations(invited_user, status, expires_at desc);

create table if not exists public.live_guest_participants (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invitation_id uuid not null unique references public.live_guest_invitations(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  audio_only boolean not null default false,
  primary key (room_id, user_id)
);

create index if not exists live_guest_participants_room_joined_idx
  on public.live_guest_participants(room_id, joined_at asc);

alter table public.live_guest_invitations enable row level security;
alter table public.live_guest_participants enable row level security;

create policy "guest invitations are visible to sender and recipient"
on public.live_guest_invitations for select to authenticated
using (invited_by = auth.uid() or invited_user = auth.uid());

create policy "guest roster is visible to room viewers"
on public.live_guest_participants for select to authenticated
using (public.can_view_tikora_live_room(room_id));

revoke all on public.live_guest_invitations from anon, authenticated;
revoke all on public.live_guest_participants from anon, authenticated;
grant select on public.live_guest_invitations to authenticated;
grant select on public.live_guest_participants to authenticated;

-- Include accepted guests as room members for private/follower-only room access.
create or replace function public.is_tikora_live_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select
    exists (
      select 1 from public.live_participants p
      where p.room_id = p_room_id and p.user_id = auth.uid()
    )
    or exists (
      select 1 from public.live_guest_participants g
      where g.room_id = p_room_id and g.user_id = auth.uid()
    );
$$;

create or replace function public.can_view_tikora_live_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1 from public.live_rooms r
    where r.id = p_room_id
      and (
        r.host_id = auth.uid()
        or public.is_tikora_live_room_member(r.id)
        or (r.status = 'live' and r.audience = 'public')
        or (
          r.status = 'live' and r.audience = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.followed_id = r.host_id
          )
        )
      )
  );
$$;

create or replace function public.send_tikora_guest_invitation(
  p_room_id uuid,
  p_invited_user uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_enabled boolean;
  v_limit integer;
  v_guest_count integer;
  v_pending_count integer;
  v_invite_id uuid;
  v_room_name text;
  v_room_title text;
  v_room_mode text;
  v_room_audience text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a guest';
  end if;

  select host_id, multi_guest_enabled, multi_guest_limit, room_name, title, mode, audience
    into v_host_id, v_enabled, v_limit, v_room_name, v_room_title, v_room_mode, v_room_audience
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite Multi-Guest participants';
  end if;
  if not v_enabled then raise exception 'Multi-Guest is currently disabled for this LIVE'; end if;

  if exists (
    select 1 from public.live_participants p
    where p.room_id = p_room_id and p.user_id = p_invited_user
  ) or exists (
    select 1 from public.live_guest_participants g
    where g.room_id = p_room_id and g.user_id = p_invited_user
  ) then
    raise exception 'This creator is already participating in the LIVE';
  end if;

  select id into v_invite_id
  from public.live_guest_invitations
  where room_id = p_room_id and invited_user = p_invited_user
    and status = 'pending' and expires_at > now()
  limit 1;
  if v_invite_id is not null then return v_invite_id; end if;

  update public.live_guest_invitations
  set status = 'expired', responded_at = now()
  where room_id = p_room_id and invited_user = p_invited_user
    and status = 'pending' and expires_at <= now();

  select count(*) into v_guest_count
  from public.live_guest_participants where room_id = p_room_id;

  select count(*) into v_pending_count
  from public.live_guest_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if v_guest_count + v_pending_count >= v_limit then
    raise exception 'The Multi-Guest room has reached its guest limit';
  end if;

  insert into public.live_guest_invitations(room_id, invited_by, invited_user, room_name, room_title, room_mode, room_audience)
  values (p_room_id, auth.uid(), p_invited_user, v_room_name, v_room_title, v_room_mode, v_room_audience)
  returning id into v_invite_id;

  return v_invite_id;
end;
$$;

create or replace function public.respond_to_tikora_guest_invitation(
  p_invitation_id uuid,
  p_accept boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_invite public.live_guest_invitations%rowtype;
  v_host_id uuid;
  v_enabled boolean;
  v_limit integer;
  v_guest_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  -- Lock the LIVE room before the invitation row, matching the host-side
  -- invitation/removal RPC lock order and preventing cross-action deadlocks.
  select * into v_invite
  from public.live_guest_invitations
  where id = p_invitation_id and invited_user = auth.uid();

  if not found then raise exception 'Guest invitation not found'; end if;

  perform 1 from public.live_rooms
  where id = v_invite.room_id
  for update;

  select * into v_invite
  from public.live_guest_invitations
  where id = p_invitation_id and invited_user = auth.uid()
  for update;

  if not found then raise exception 'Guest invitation not found'; end if;
  if v_invite.status <> 'pending' then raise exception 'Guest invitation is no longer pending'; end if;

  if v_invite.expires_at <= now() then
    update public.live_guest_invitations set status = 'expired', responded_at = now()
    where id = p_invitation_id;
    return null;
  end if;

  if not p_accept then
    update public.live_guest_invitations set status = 'declined', responded_at = now()
    where id = p_invitation_id;
    return v_invite.room_id;
  end if;

  select host_id, multi_guest_enabled, multi_guest_limit
    into v_host_id, v_enabled, v_limit
  from public.live_rooms
  where id = v_invite.room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> v_invite.invited_by then
    raise exception 'This LIVE is no longer active';
  end if;
  if not v_enabled then raise exception 'The host has disabled Multi-Guest for this LIVE'; end if;

  select count(*) into v_guest_count
  from public.live_guest_participants where room_id = v_invite.room_id;

  if v_guest_count >= v_limit then raise exception 'The Multi-Guest room is full'; end if;

  if exists (
    select 1 from public.live_participants p
    where p.room_id = v_invite.room_id and p.user_id = auth.uid()
  ) then
    raise exception 'You are already a host or co-host in this LIVE';
  end if;

  insert into public.live_guest_participants(room_id, user_id, invitation_id, invited_by)
  values (v_invite.room_id, auth.uid(), v_invite.id, v_invite.invited_by)
  on conflict (room_id, user_id) do nothing;

  update public.live_guest_invitations
  set status = 'accepted', responded_at = now()
  where id = v_invite.id;

  return v_invite.room_id;
end;
$$;

create or replace function public.remove_tikora_live_guest(
  p_room_id uuid,
  p_guest_user uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_guest_removed integer := 0;
  v_invite_cancelled integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id into v_host_id from public.live_rooms
  where id = p_room_id and status = 'live' for update;
  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can remove a guest';
  end if;
  delete from public.live_guest_participants
  where room_id = p_room_id and user_id = p_guest_user;
  get diagnostics v_guest_removed = row_count;
  update public.live_guest_invitations
  set status = 'cancelled', responded_at = now()
  where room_id = p_room_id and invited_user = p_guest_user and status = 'pending';
  get diagnostics v_invite_cancelled = row_count;
  return v_guest_removed > 0 or v_invite_cancelled > 0;
end;
$$;

create or replace function public.leave_tikora_multi_guest_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.live_guest_participants
  where room_id = p_room_id and user_id = auth.uid();
  return found;
end;
$$;

grant execute on function public.send_tikora_guest_invitation(uuid,uuid) to authenticated;
grant execute on function public.respond_to_tikora_guest_invitation(uuid,boolean) to authenticated;
grant execute on function public.remove_tikora_live_guest(uuid,uuid) to authenticated;
grant execute on function public.leave_tikora_multi_guest_room(uuid) to authenticated;

revoke all on function public.send_tikora_guest_invitation(uuid,uuid) from public, anon;
revoke all on function public.respond_to_tikora_guest_invitation(uuid,boolean) from public, anon;
revoke all on function public.remove_tikora_live_guest(uuid,uuid) from public, anon;
revoke all on function public.leave_tikora_multi_guest_room(uuid) from public, anon;

do $$
declare
  v_table text;
begin
  foreach v_table in array array['live_guest_invitations','live_guest_participants'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;


-- Extend the existing atomic gift ledger so guests can receive gifts independently
-- of the Co-host participant table.
create or replace function public.send_gift(
  p_room_id uuid,
  p_recipient_id uuid,
  p_gift_id text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_sender_id uuid := auth.uid();
  v_host_id uuid;
  v_cost integer;
  v_total bigint;
  v_gift_name text;
  v_event_id uuid;
  v_remaining bigint;
  v_xp bigint;
begin
  if v_sender_id is null then
    raise exception 'Authentication required';
  end if;
  if p_quantity < 1 or p_quantity > 100 then
    raise exception 'Gift quantity must be between 1 and 100';
  end if;
  if p_recipient_id = v_sender_id then
    raise exception 'You cannot send a gift to yourself';
  end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id and status = 'live';

  if v_host_id is null then
    raise exception 'Live room is not active';
  end if;

  if not (
    exists (
      select 1 from public.live_participants
      where room_id = p_room_id and user_id = p_recipient_id
    )
    or exists (
      select 1 from public.live_guest_participants
      where room_id = p_room_id and user_id = p_recipient_id
    )
  ) then
    raise exception 'Recipient is not a participant in this room';
  end if;

  select coin_cost, name into v_cost, v_gift_name
  from public.gifts
  where id = p_gift_id and active = true;

  if v_cost is null then
    raise exception 'Gift is unavailable';
  end if;

  v_total := v_cost::bigint * p_quantity::bigint;

  update public.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;

  if v_remaining is null then
    raise exception 'Insufficient coin balance';
  end if;

  insert into public.gift_events (room_id, sender_id, recipient_id, gift_id, quantity, coins_spent)
  values (p_room_id, v_sender_id, p_recipient_id, p_gift_id, p_quantity, v_total)
  returning id into v_event_id;

  insert into public.wallet_transactions (user_id, transaction_type, amount, reference_id, note)
  values (v_sender_id, 'gift_spend', -v_total, v_event_id, 'Sent ' || p_quantity || ' x ' || v_gift_name);

  update public.profiles
  set gifter_xp = gifter_xp + v_total, updated_at = now()
  where id = v_sender_id
  returning gifter_xp into v_xp;

  insert into public.league_scores (user_id, cycle_start, points)
  values (p_recipient_id, date_trunc('week', now())::date, v_total)
  on conflict (user_id, cycle_start)
  do update set points = public.league_scores.points + excluded.points, updated_at = now();

  return jsonb_build_object(
    'event_id', v_event_id,
    'gift_name', v_gift_name,
    'coins_spent', v_total,
    'coins_remaining', v_remaining,
    'gifter_xp', v_xp
  );
end;
$$;

revoke all on function public.send_gift(uuid, uuid, text, integer) from public, anon;
grant execute on function public.send_gift(uuid, uuid, text, integer) to authenticated;

drop policy if exists "gift events are visible to room participants" on public.gift_events;
create policy "gift events are visible to room participants and guests"
on public.gift_events for select to authenticated
using (
  exists (
    select 1 from public.live_participants p
    where p.room_id = public.gift_events.room_id and p.user_id = auth.uid()
  )
  or exists (
    select 1 from public.live_guest_participants g
    where g.room_id = public.gift_events.room_id and g.user_id = auth.uid()
  )
);


-- Keep the two LIVE participation models mutually exclusive at the database layer.
-- Locking the room row serializes a direct co-host insert against a guest acceptance.
create or replace function public.enforce_tikora_live_role_separation()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
begin
  perform 1 from public.live_rooms where id = new.room_id for update;

  if tg_table_name = 'live_guest_participants' then
    if exists (
      select 1 from public.live_participants p
      where p.room_id = new.room_id and p.user_id = new.user_id
    ) then
      raise exception 'A creator cannot occupy both Co-host and Multi-Guest roles in one LIVE';
    end if;
  else
    if exists (
      select 1 from public.live_guest_participants g
      where g.room_id = new.room_id and g.user_id = new.user_id
    ) then
      raise exception 'A creator cannot occupy both Co-host and Multi-Guest roles in one LIVE';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_live_guest_role_separation on public.live_guest_participants;
create trigger tikora_live_guest_role_separation
before insert or update on public.live_guest_participants
for each row execute function public.enforce_tikora_live_role_separation();

drop trigger if exists tikora_live_cohost_role_separation on public.live_participants;
create trigger tikora_live_cohost_role_separation
before insert or update on public.live_participants
for each row execute function public.enforce_tikora_live_role_separation();

revoke all on function public.enforce_tikora_live_role_separation() from public, anon, authenticated;

-- Harden the co-host invitation RPC against active Multi-Guest participants.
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
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a co-host';
  end if;

  select host_id, cohost_format into v_host_id, v_format
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite co-hosts';
  end if;

  if exists (
    select 1 from public.live_guest_participants g
    where g.room_id = p_room_id and g.user_id = p_invited_user
  ) then
    raise exception 'This creator is already a Multi-Guest participant';
  end if;

  if exists (
    select 1 from public.live_participants p
    where p.room_id = p_room_id and p.user_id = p_invited_user
  ) then
    raise exception 'This creator is already a host or co-host in the LIVE';
  end if;

  v_max_hosts := case v_format when 'Duo' then 2 when 'Trio' then 3 when 'Squad' then 4 when 'Team 2v2' then 4 else 4 end;

  select id into v_invite_id
  from public.live_invitations
  where room_id = p_room_id and invited_user = p_invited_user
    and status = 'pending' and expires_at > now()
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
  where room_id = p_room_id and status = 'pending' and expires_at <= now();

  select count(*) into v_current_hosts
  from public.live_participants
  where room_id = p_room_id;

  select count(*) into v_pending_invites
  from public.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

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

revoke all on function public.send_tikora_cohost_invitation(uuid,uuid,text) from public, anon;
grant execute on function public.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;

-- Use the same room-then-invitation lock order as Multi-Guest acceptance.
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

  if p_accept then
    select host_id into v_host_id
    from public.live_rooms
    where id = v_invite.room_id and status = 'live';

    if v_host_id is null then raise exception 'LIVE room is no longer active'; end if;
    if v_host_id = auth.uid() then raise exception 'You are already hosting this LIVE'; end if;

    if exists (
      select 1 from public.live_guest_participants g
      where g.room_id = v_invite.room_id and g.user_id = auth.uid()
    ) then
      raise exception 'Leave the Multi-Guest seat before joining as a co-host';
    end if;

    insert into public.live_participants(room_id,user_id,role,team)
    values (v_invite.room_id,auth.uid(),'co_host',v_invite.team)
    on conflict (room_id,user_id)
    do update set role = 'co_host', team = excluded.team;

    update public.live_invitations
    set status = 'accepted', responded_at = now()
    where id = p_invitation_id;
  else
    update public.live_invitations
    set status = 'declined', responded_at = now()
    where id = p_invitation_id;
  end if;

  return jsonb_build_object(
    'invitation_id', p_invitation_id,
    'status', case when p_accept then 'accepted' else 'declined' end
  );
end;
$$;

revoke all on function public.respond_to_tikora_cohost_invitation(uuid,boolean) from public, anon;
grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;
