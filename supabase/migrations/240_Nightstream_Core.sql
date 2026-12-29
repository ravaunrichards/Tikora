-- Nightstream-owned objects only. Additive to the shared TIKORA Supabase project.
create extension if not exists pgcrypto;

  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id),
  note text
);

create or replace function public.nightstream_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select auth.uid() is not null and exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin'); $$;
revoke all on function public.nightstream_is_admin() from public;
grant execute on function public.nightstream_is_admin() to authenticated, service_role;

create table if not exists public.nightstream_age_assurance (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null,
  provider_reference text not null,
  status text not null check (status in ('pending','verified','rejected','expired','review')),
  jurisdiction text not null,
  jurisdiction_allowed boolean not null default false,
  verified_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint nightstream_age_verified_requires_dates check (status <> 'verified' or (verified_at is not null and expires_at is not null and expires_at > verified_at))
);
alter table public.nightstream_age_assurance enable row level security;
revoke all on public.nightstream_age_assurance from anon, authenticated;
grant all on public.nightstream_age_assurance to service_role;

create or replace function public.nightstream_has_access()
returns boolean language sql stable security definer set search_path = ''
as $$
 select public.nightstream_is_admin() or exists (
  select 1 from public.nightstream_age_assurance a where a.user_id = auth.uid()
   and a.status = 'verified' and a.jurisdiction_allowed = true
   and a.verified_at <= now() and a.expires_at > now()
 );
$$;
revoke all on function public.nightstream_has_access() from public;
grant execute on function public.nightstream_has_access() to authenticated, service_role;

create table if not exists public.nightstream_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 handle text not null unique check (handle ~ '^[a-zA-Z0-9_]{3,30}$'),
 display_name text not null check (char_length(display_name) between 1 and 60),
 bio text not null default '' check (char_length(bio) <= 500),
 avatar_object_key text, cover_object_key text,
 visibility text not null default 'public' check (visibility in ('public','private')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.nightstream_creator_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 creator_status text not null default 'pending' check (creator_status in ('pending','approved','suspended')),
 category text, intro text not null default '' check (char_length(intro) <= 1000),
 approved_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.nightstream_media (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 object_key text not null unique, media_type text not null check (media_type in ('video','image')),
 title text not null check (char_length(title) between 1 and 120),
 description text not null default '' check (char_length(description) <= 2000),
 audience text not null default 'private' check (audience in ('public','followers','private')),
 rights_confirmed boolean not null default false,
 moderation_state text not null default 'pending' check (moderation_state in ('pending','approved','rejected','removed')),
 created_at timestamptz not null default now()
);
create table if not exists public.nightstream_live_rooms (
 id uuid primary key default gen_random_uuid(), host_id uuid not null references auth.users(id) on delete cascade,
 room_key text not null unique default ('ns-' || replace(gen_random_uuid()::text,'-','')),
 title text not null check (char_length(title) between 1 and 120),
 description text not null default '' check (char_length(description) <= 500),
 audience text not null default 'public' check (audience in ('public','followers','invite')),
 status text not null default 'scheduled' check (status in ('scheduled','initializing','live','ended','blocked')),
 comments_enabled boolean not null default true, started_at timestamptz, ended_at timestamptz,
 created_at timestamptz not null default now(),
 constraint nightstream_room_end_after_start check (ended_at is null or started_at is null or ended_at >= started_at)
);
create index if not exists nightstream_live_rooms_discovery_idx on public.nightstream_live_rooms(status, started_at desc) where status = 'live';
create index if not exists nightstream_live_rooms_host_idx on public.nightstream_live_rooms(host_id, created_at desc);
create unique index if not exists nightstream_one_active_room_per_host_idx on public.nightstream_live_rooms(host_id) where status in ('initializing','live');

create table if not exists public.nightstream_live_participants (
 room_id uuid not null references public.nightstream_live_rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('host','guest','moderator','viewer')),
 state text not null default 'invited' check (state in ('invited','requested','approved','connected','left','removed','banned')),
 can_publish boolean not null default false, consent_confirmed_at timestamptz,
 joined_at timestamptz, left_at timestamptz, primary key (room_id,user_id)
);
create index if not exists nightstream_participants_user_idx on public.nightstream_live_participants(user_id,state);
create table if not exists public.nightstream_chat_messages (
 id uuid primary key default gen_random_uuid(), room_id uuid not null references public.nightstream_live_rooms(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null check (char_length(body) between 1 and 2000),
 moderation_state text not null default 'visible' check (moderation_state in ('visible','hidden','removed')),
 created_at timestamptz not null default now()
);
create index if not exists nightstream_chat_room_time_idx on public.nightstream_chat_messages(room_id,created_at);

do $ begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='nightstream_chat_messages') then
  alter publication supabase_realtime add table public.nightstream_chat_messages;
 end if;
end $;
create table if not exists public.nightstream_reports (
 id uuid primary key default gen_random_uuid(), reporter_id uuid not null references auth.users(id) on delete cascade,
 target_user_id uuid references auth.users(id) on delete set null,
 room_id uuid references public.nightstream_live_rooms(id) on delete set null,
 media_id uuid references public.nightstream_media(id) on delete set null,
 category text not null check (category in ('safety','harassment','copyright','privacy','other')),
 details text not null check (char_length(details) between 10 and 3000),
 status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
 created_at timestamptz not null default now()
);
create table if not exists public.nightstream_audit_events (
 id bigint generated always as identity primary key, actor_id uuid references auth.users(id) on delete set null,
 event_type text not null, target_type text, target_id text,
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists nightstream_audit_created_idx on public.nightstream_audit_events(created_at desc);

create or replace function public.nightstream_touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists nightstream_profiles_touch on public.nightstream_profiles;
create trigger nightstream_profiles_touch before update on public.nightstream_profiles for each row execute function public.nightstream_touch_updated_at();

alter table public.nightstream_profiles enable row level security;
alter table public.nightstream_creator_profiles enable row level security;
alter table public.nightstream_media enable row level security;
alter table public.nightstream_live_rooms enable row level security;
alter table public.nightstream_live_participants enable row level security;
alter table public.nightstream_chat_messages enable row level security;
alter table public.nightstream_reports enable row level security;
alter table public.nightstream_audit_events enable row level security;

create policy "nightstream profiles require platform access" on public.nightstream_profiles for select to authenticated
 using (public.nightstream_has_access() and (visibility='public' or user_id=auth.uid() or public.nightstream_is_admin()));
create policy "nightstream users create own profile" on public.nightstream_profiles for insert to authenticated
 with check (public.nightstream_has_access() and user_id=auth.uid());
create policy "nightstream users update own profile" on public.nightstream_profiles for update to authenticated
 using (public.nightstream_has_access() and (user_id=auth.uid() or public.nightstream_is_admin()))
 with check (public.nightstream_has_access() and (user_id=auth.uid() or public.nightstream_is_admin()));

create policy "nightstream creators visible to eligible users" on public.nightstream_creator_profiles for select to authenticated
 using (public.nightstream_has_access() and (creator_status='approved' or user_id=auth.uid() or public.nightstream_is_admin()));
create policy "nightstream creator self insert" on public.nightstream_creator_profiles for insert to authenticated
 with check (public.nightstream_has_access() and user_id=auth.uid() and creator_status='pending' and approved_at is null);
create policy "nightstream creator self update" on public.nightstream_creator_profiles for update to authenticated
 using (public.nightstream_has_access() and (user_id=auth.uid() or public.nightstream_is_admin()))
 with check (public.nightstream_has_access() and (user_id=auth.uid() or public.nightstream_is_admin()));

create policy "nightstream media visible only when eligible" on public.nightstream_media for select to authenticated
 using (public.nightstream_has_access() and (owner_id=auth.uid() or public.nightstream_is_admin() or (moderation_state='approved' and audience='public')));
create policy "nightstream media owner insert" on public.nightstream_media for insert to authenticated
 with check (public.nightstream_has_access() and owner_id=auth.uid() and rights_confirmed=true and moderation_state='pending');
create policy "nightstream media owner update" on public.nightstream_media for update to authenticated
 using (public.nightstream_has_access() and (owner_id=auth.uid() or public.nightstream_is_admin()))
 with check (public.nightstream_has_access() and (owner_id=auth.uid() or public.nightstream_is_admin()));

create policy "nightstream live discovery requires access" on public.nightstream_live_rooms for select to authenticated
 using (public.nightstream_has_access() and ((status='live' and audience='public') or host_id=auth.uid() or public.nightstream_is_admin()));
create policy "nightstream host creates own room" on public.nightstream_live_rooms for insert to authenticated
 with check (public.nightstream_has_access() and host_id=auth.uid() and status='scheduled');
-- Room lifecycle transitions are service-role only; clients cannot mark a room live.

create policy "nightstream participants see room members" on public.nightstream_live_participants for select to authenticated
 using (public.nightstream_has_access() and (user_id=auth.uid() or public.nightstream_is_admin() or exists (
  select 1 from public.nightstream_live_rooms host_room
  where host_room.id=nightstream_live_participants.room_id and host_room.host_id=auth.uid()
 )));
create policy "nightstream participants request own access" on public.nightstream_live_participants for insert to authenticated
 with check (public.nightstream_has_access() and user_id=auth.uid() and role='viewer' and state='requested' and can_publish=false);
create policy "nightstream participants leave" on public.nightstream_live_participants for update to authenticated
 using (public.nightstream_has_access() and user_id=auth.uid())
 with check (public.nightstream_has_access() and user_id=auth.uid() and state in ('left','requested'));

create policy "nightstream chat read" on public.nightstream_chat_messages for select to authenticated
 using (public.nightstream_has_access() and (public.nightstream_is_admin() or (moderation_state='visible' and exists (
  select 1 from public.nightstream_live_participants p where p.room_id=nightstream_chat_messages.room_id and p.user_id=auth.uid() and p.state='connected'
 ))));
create policy "nightstream chat send" on public.nightstream_chat_messages for insert to authenticated
 with check (public.nightstream_has_access() and sender_id=auth.uid() and moderation_state='visible'
  and exists (select 1 from public.nightstream_live_rooms r where r.id=room_id and r.status='live' and r.comments_enabled)
  and exists (select 1 from public.nightstream_live_participants p where p.room_id=nightstream_chat_messages.room_id and p.user_id=auth.uid() and p.state='connected')
 );
create policy "nightstream reports create own" on public.nightstream_reports for insert to authenticated
 with check (public.nightstream_has_access() and reporter_id=auth.uid() and status='open');
create policy "nightstream reports read admin" on public.nightstream_reports for select to authenticated using (public.nightstream_is_admin());
create policy "nightstream audit admin read" on public.nightstream_audit_events for select to authenticated using (public.nightstream_is_admin());

grant select,insert,update on public.nightstream_profiles to authenticated;
grant select,insert on public.nightstream_creator_profiles,public.nightstream_media,public.nightstream_live_participants,public.nightstream_chat_messages,public.nightstream_reports to authenticated;
grant update (category,intro) on public.nightstream_creator_profiles to authenticated;
grant update (title,description,audience) on public.nightstream_media to authenticated;
grant update (state) on public.nightstream_live_participants to authenticated;
grant select,insert on public.nightstream_live_rooms to authenticated;
grant all on public.nightstream_profiles,public.nightstream_creator_profiles,public.nightstream_media,public.nightstream_live_rooms,public.nightstream_live_participants,public.nightstream_chat_messages,public.nightstream_reports to service_role;
