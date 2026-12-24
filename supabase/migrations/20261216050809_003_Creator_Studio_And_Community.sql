-- Creator workflows and backend data foundations mapped from the complete reference collections.
-- Invite actions are server-side RPCs; clients cannot self-promote into a live room.

create table if not exists public.live_invitations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  invited_user uuid not null references public.profiles(id) on delete cascade,
  team text not null default 'a' check (team in ('a','b')),
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  responded_at timestamptz,
  check (invited_by <> invited_user)
);

create unique index if not exists one_pending_live_invite_per_user
  on public.live_invitations(room_id, invited_user)
  where status = 'pending';

create table if not exists public.fan_clubs (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null,
  description text not null default '',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fan_club_memberships (
  fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  fan_level smallint not null default 1 check (fan_level between 1 and 50),
  joined_at timestamptz not null default now(),
  primary key (fan_club_id, user_id)
);

create table if not exists public.fan_club_perks (
  id uuid primary key default gen_random_uuid(),
  fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
  min_level smallint not null check (min_level between 1 and 50),
  name text not null,
  description text not null default '',
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.live_goals (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.live_rooms(id) on delete cascade,
  host_id uuid not null references public.profiles(id) on delete cascade,
  goal_type text not null check (goal_type in ('gift','viewer','like','duration','custom')),
  title text not null,
  target_value bigint not null check (target_value > 0),
  current_value bigint not null default 0 check (current_value >= 0),
  is_public boolean not null default true,
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.live_recordings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.live_rooms(id) on delete set null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'LIVE recording',
  storage_path text not null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  visibility text not null default 'private' check (visibility in ('private','followers','public')),
  status text not null default 'processing'
    check (status in ('processing','ready','failed','deleted')),
  created_at timestamptz not null default now()
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  notification_type text not null,
  title text not null,
  body text not null default '',
  reference_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.live_assistant_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  assistant_enabled boolean not null default false,
  pin_cards_on_mention boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.cohost_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_region text,
  creator_type text not null default 'any'
    check (creator_type in ('any','music','gaming','lifestyle','talk')),
  updated_at timestamptz not null default now()
);

create table if not exists public.video_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Untitled draft',
  source_storage_path text,
  cover_storage_path text,
  trim_start_ms integer not null default 0 check (trim_start_ms >= 0),
  trim_end_ms integer check (trim_end_ms is null or trim_end_ms >= trim_start_ms),
  selected_effects text[] not null default '{}',
  selected_stickers text[] not null default '{}',
  soundtrack_id text,
  status text not null default 'draft'
    check (status in ('draft','processing','published','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists live_invites_user_status_idx
  on public.live_invitations(invited_user,status,created_at desc);
create index if not exists fan_club_members_user_idx
  on public.fan_club_memberships(user_id,joined_at desc);
create index if not exists live_goals_host_idx
  on public.live_goals(host_id,created_at desc);
create index if not exists live_recordings_host_idx
  on public.live_recordings(host_id,created_at desc);
create index if not exists notifications_user_created_idx
  on public.user_notifications(user_id,created_at desc);

alter table public.live_invitations enable row level security;
alter table public.fan_clubs enable row level security;
alter table public.fan_club_memberships enable row level security;
alter table public.fan_club_perks enable row level security;
alter table public.live_goals enable row level security;
alter table public.live_recordings enable row level security;
alter table public.user_notifications enable row level security;
alter table public.live_assistant_preferences enable row level security;
alter table public.cohost_preferences enable row level security;
alter table public.video_drafts enable row level security;

create policy "invites visible to sender and recipient"
on public.live_invitations for select
using (invited_by = auth.uid() or invited_user = auth.uid());

create policy "fan clubs visible when enabled or to their creator"
on public.fan_clubs for select
using (enabled = true or creator_id = auth.uid());
create policy "creators manage their own fan club"
on public.fan_clubs for all
using (creator_id = auth.uid())
with check (creator_id = auth.uid());

create policy "fan memberships visible to member or club creator"
on public.fan_club_memberships for select
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);
create policy "users may join an enabled fan club as themselves"
on public.fan_club_memberships for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.enabled = true
  )
);
create policy "users may leave their own fan club membership"
on public.fan_club_memberships for delete
using (user_id = auth.uid());

create policy "enabled fan club perks are public"
on public.fan_club_perks for select
using (
  enabled = true
  or exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);
create policy "fan club owners manage perks"
on public.fan_club_perks for all
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

create policy "public goals and owner goals are visible"
on public.live_goals for select
using (is_public = true or host_id = auth.uid());
create policy "creators manage their goals"
on public.live_goals for all
using (host_id = auth.uid())
with check (host_id = auth.uid());

create policy "recordings visible to their audience and owner"
on public.live_recordings for select
using (
  host_id = auth.uid()
  or visibility = 'public'
  or (
    visibility = 'followers'
    and exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid() and f.followed_id = host_id
    )
  )
);
create policy "creators manage their recordings"
on public.live_recordings for all
using (host_id = auth.uid())
with check (host_id = auth.uid());

create policy "users read their own notifications"
on public.user_notifications for select
using (user_id = auth.uid());
create policy "users mark their own notifications read"
on public.user_notifications for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "users manage their assistant preferences"
on public.live_assistant_preferences for all
using (user_id = auth.uid())
with check (user_id = auth.uid());
create policy "users manage their cohost preferences"
on public.cohost_preferences for all
using (user_id = auth.uid())
with check (user_id = auth.uid());
create policy "users manage their own video drafts"
on public.video_drafts for all
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

-- The invitation recipient is the only user allowed to accept or decline.
-- The room owner is the only user allowed to create invitations.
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
  v_invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id and status = 'live';

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the live host can invite co-hosts';
  end if;
  if p_invited_user = auth.uid() then raise exception 'You cannot invite yourself'; end if;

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
  v_invite public.live_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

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
    raise exception 'Invitation has expired';
  end if;

  if p_accept then
    if not exists (
      select 1 from public.live_rooms r
      where r.id = v_invite.room_id and r.status = 'live'
    ) then
      raise exception 'LIVE room is no longer active';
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

grant execute on function public.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;
grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;
