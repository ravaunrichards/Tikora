-- Phase 3: Advanced LIVE broadcasting operations.
-- Additive only: keeps LiveKit publisher identities, independent Co-Host membership,
-- Multi-Guest seats, battle scoring and existing recording contracts intact.

begin;

alter table public.live_rooms
  add column if not exists description text not null default '',
  add column if not exists category text not null default 'Community',
  add column if not exists cover_path text,
  add column if not exists chat_slow_mode_seconds smallint not null default 0,
  add column if not exists followers_only_chat boolean not null default false,
  add column if not exists chat_word_filter text[] not null default '{}';

alter table public.live_rooms
  drop constraint if exists live_rooms_chat_slow_mode_seconds_check;
alter table public.live_rooms
  add constraint live_rooms_chat_slow_mode_seconds_check
  check (chat_slow_mode_seconds between 0 and 120);

alter table public.live_rooms
  drop constraint if exists live_rooms_chat_word_filter_check;
alter table public.live_rooms
  add constraint live_rooms_chat_word_filter_check
  check (cardinality(chat_word_filter) <= 50);

create table if not exists public.live_broadcast_schedules (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category text not null default 'Community' check (char_length(category) between 1 and 48),
  cover_path text,
  audience text not null default 'public' check (audience in ('public','followers','private')),
  scheduled_at timestamptz not null,
  notify_followers boolean not null default true,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled','live','ended')),
  linked_room_id uuid references public.live_rooms(id) on delete set null,
  reminder_notifications_sent_at timestamptz,
  started_notifications_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists live_broadcast_schedules_discovery_idx
  on public.live_broadcast_schedules(status, audience, scheduled_at);
create index if not exists live_broadcast_schedules_host_idx
  on public.live_broadcast_schedules(host_id, status, scheduled_at);

alter table public.live_rooms
  add column if not exists broadcast_schedule_id uuid
  references public.live_broadcast_schedules(id) on delete set null;

create table if not exists public.live_schedule_reminders (
  schedule_id uuid not null references public.live_broadcast_schedules(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (schedule_id, user_id)
);

alter table public.live_broadcast_schedules enable row level security;
alter table public.live_schedule_reminders enable row level security;

revoke all on public.live_broadcast_schedules from public, anon;
revoke all on public.live_schedule_reminders from public, anon;
grant select on public.live_broadcast_schedules to authenticated;
grant select, insert, delete on public.live_schedule_reminders to authenticated;

drop policy if exists "LIVE schedules visible to their audience" on public.live_broadcast_schedules;
create policy "LIVE schedules visible to their audience"
  on public.live_broadcast_schedules for select to authenticated
  using (
    host_id = (select auth.uid())
    or (
      status = 'scheduled'
      and audience = 'public'
    )
    or (
      status = 'scheduled'
      and audience = 'followers'
      and exists (
        select 1 from public.follows f
        where f.follower_id = (select auth.uid())
          and f.followed_id = live_broadcast_schedules.host_id
      )
    )
  );

drop policy if exists "Users read their own LIVE schedule reminders" on public.live_schedule_reminders;
create policy "Users read their own LIVE schedule reminders"
  on public.live_schedule_reminders for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users set reminders for viewable LIVE schedules" on public.live_schedule_reminders;
create policy "Users set reminders for viewable LIVE schedules"
  on public.live_schedule_reminders for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.live_broadcast_schedules s
      where s.id = schedule_id
        and s.status = 'scheduled'
        and s.host_id <> (select auth.uid())
        and (
          s.audience = 'public'
          or (
            s.audience = 'followers'
            and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid())
                and f.followed_id = s.host_id
            )
          )
        )
    )
  );

drop policy if exists "Users remove their own LIVE schedule reminders" on public.live_schedule_reminders;
create policy "Users remove their own LIVE schedule reminders"
  on public.live_schedule_reminders for delete to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.live_room_moderators (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  granted_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.live_room_moderators enable row level security;
revoke all on public.live_room_moderators from public, anon, authenticated;

create index if not exists live_room_moderators_user_idx
  on public.live_room_moderators(user_id, room_id);

alter table public.live_chat_messages
  add column if not exists is_pinned boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.profiles(id) on delete set null;

create index if not exists live_chat_messages_moderation_idx
  on public.live_chat_messages(room_id, created_at desc)
  where deleted_at is null;

create table if not exists public.live_chat_moderation_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  message_id uuid not null references public.live_chat_messages(id) on delete cascade,
  action text not null check (action in ('remove','pin','unpin')),
  actor_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists live_chat_moderation_events_room_idx
  on public.live_chat_moderation_events(room_id, created_at desc);

alter table public.live_chat_moderation_events enable row level security;
revoke all on public.live_chat_moderation_events from public, anon, authenticated;
grant select on public.live_chat_moderation_events to authenticated;

drop policy if exists "LIVE chat moderation events are visible to room viewers" on public.live_chat_moderation_events;
create policy "LIVE chat moderation events are visible to room viewers"
  on public.live_chat_moderation_events for select to authenticated
  using (public.can_view_tikora_live_room(room_id));

do $moderation_publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      execute 'alter publication supabase_realtime add table public.live_chat_moderation_events';
    exception
      when duplicate_object then null;
    end;
  end if;
end;
$moderation_publication$;

create unique index if not exists live_chat_one_pinned_message_per_room_idx
  on public.live_chat_messages(room_id)
  where is_pinned = true and deleted_at is null;

create table if not exists public.live_room_analytics_snapshots (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  minute_started_at timestamptz not null,
  peak_concurrent_viewers integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (room_id, minute_started_at)
);

create table if not exists public.live_broadcast_analytics_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('share')),
  created_at timestamptz not null default now()
);

alter table public.live_room_analytics_snapshots enable row level security;
alter table public.live_broadcast_analytics_events enable row level security;
revoke all on public.live_room_analytics_snapshots from public, anon, authenticated;
revoke all on public.live_broadcast_analytics_events from public, anon, authenticated;
grant all on public.live_room_analytics_snapshots to service_role;
grant all on public.live_broadcast_analytics_events to service_role;

create index if not exists live_broadcast_analytics_events_room_idx
  on public.live_broadcast_analytics_events(room_id, event_type, created_at desc);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'tikora-live-covers',
  'tikora-live-covers',
  true,
  4194304,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 4194304,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "LIVE owners upload their own broadcast covers" on storage.objects;
create policy "LIVE owners upload their own broadcast covers"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tikora-live-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "LIVE owners update their own broadcast covers" on storage.objects;
create policy "LIVE owners update their own broadcast covers"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'tikora-live-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'tikora-live-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "LIVE owners delete their own broadcast covers" on storage.objects;
create policy "LIVE owners delete their own broadcast covers"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'tikora-live-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.is_tikora_live_pro(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1 from public.user_badges ub
    where ub.user_id = coalesce(p_user_id, auth.uid())
      and ub.badge_id = 'live_pro'
  );
$$;

revoke all on function public.is_tikora_live_pro(uuid) from public, anon;
grant execute on function public.is_tikora_live_pro(uuid) to authenticated;

create or replace function public.schedule_tikora_live_broadcast(
  p_title text,
  p_description text default '',
  p_category text default 'Community',
  p_audience text default 'public',
  p_scheduled_at timestamptz default null,
  p_notify_followers boolean default true,
  p_cover_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_pro boolean;
  v_active_count integer;
  v_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 80 then
    raise exception 'LIVE title must contain between 1 and 80 characters';
  end if;
  if char_length(coalesce(p_description,'')) > 500 then
    raise exception 'LIVE description cannot exceed 500 characters';
  end if;
  if char_length(btrim(coalesce(p_category,''))) not between 1 and 48 then
    raise exception 'Choose a LIVE category';
  end if;
  if p_audience is null or p_audience not in ('public','followers','private') then
    raise exception 'Invalid LIVE audience';
  end if;
  if p_scheduled_at is null or p_scheduled_at < now() + interval '5 minutes'
    or p_scheduled_at > now() + interval '90 days' then
    raise exception 'Schedule your LIVE at least 5 minutes ahead and within the next 90 days';
  end if;
  if p_cover_path is not null and (
    char_length(p_cover_path) > 400
    or split_part(p_cover_path,'/',1) <> v_user_id::text
  ) then
    raise exception 'LIVE cover must be uploaded to your own creator folder';
  end if;

  v_is_pro := public.is_tikora_live_pro(v_user_id);
  select count(*) into v_active_count
  from public.live_broadcast_schedules
  where host_id = v_user_id
    and status = 'scheduled'
    and scheduled_at > now();

  if v_active_count >= (case when v_is_pro then 20 else 5 end) then
    raise exception 'Your scheduled LIVE limit has been reached';
  end if;

  insert into public.live_broadcast_schedules(
    host_id,title,description,category,cover_path,audience,scheduled_at,notify_followers
  )
  values (
    v_user_id,btrim(p_title),coalesce(btrim(p_description),''),btrim(p_category),
    p_cover_path,p_audience,p_scheduled_at,coalesce(p_notify_followers,true)
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.cancel_tikora_live_broadcast_schedule(p_schedule_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_updated integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.live_broadcast_schedules
  set status = 'cancelled', updated_at = now()
  where id = p_schedule_id
    and host_id = auth.uid()
    and status = 'scheduled';
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

create or replace function public.set_tikora_live_schedule_reminder(
  p_schedule_id uuid,
  p_enabled boolean default true
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_host_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_enabled then
    select s.host_id into v_host_id
    from public.live_broadcast_schedules s
    where s.id = p_schedule_id
      and s.status = 'scheduled'
      and s.scheduled_at > now()
      and (
        s.audience = 'public'
        or (
          s.audience = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.followed_id = s.host_id
          )
        )
      );
    if v_host_id is null then raise exception 'This scheduled LIVE is unavailable to your account'; end if;
    if v_host_id = auth.uid() then raise exception 'You already own this scheduled LIVE'; end if;
    insert into public.live_schedule_reminders(schedule_id,user_id)
    values (p_schedule_id,auth.uid())
    on conflict (schedule_id,user_id) do nothing;
    return true;
  end if;

  delete from public.live_schedule_reminders
  where schedule_id = p_schedule_id and user_id = auth.uid();
  return true;
end;
$$;

create or replace function public.get_tikora_live_scheduled_broadcasts(p_limit integer default 30)
returns table (
  schedule_id uuid,
  host_id uuid,
  title text,
  description text,
  category text,
  cover_path text,
  scheduled_at timestamptz,
  username text,
  display_name text,
  avatar_url text,
  reminder_set boolean
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    s.id,
    s.host_id,
    s.title,
    s.description,
    s.category,
    s.cover_path,
    s.scheduled_at,
    coalesce(p.username,'creator'),
    coalesce(p.display_name,p.username,'Tikora creator'),
    p.avatar_url,
    exists (
      select 1 from public.live_schedule_reminders r
      where r.schedule_id = s.id and r.user_id = auth.uid()
    )
  from public.live_broadcast_schedules s
  join public.profiles p on p.id = s.host_id
  where auth.uid() is not null
    and s.status = 'scheduled'
    and s.scheduled_at > now()
    and s.host_id <> auth.uid()
    and (
      s.audience = 'public'
      or (
        s.audience = 'followers'
        and exists (
          select 1 from public.follows f
          where f.follower_id = auth.uid() and f.followed_id = s.host_id
        )
      )
    )
  order by s.scheduled_at asc
  limit greatest(1,least(coalesce(p_limit,30),100));
$$;

create or replace function public.update_tikora_live_broadcast_metadata(
  p_room_id uuid,
  p_title text,
  p_description text,
  p_category text,
  p_cover_path text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_user_id uuid := auth.uid(); v_updated integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if char_length(btrim(coalesce(p_title,''))) not between 1 and 80 then raise exception 'LIVE title must contain between 1 and 80 characters'; end if;
  if char_length(coalesce(p_description,'')) > 500 then raise exception 'LIVE description cannot exceed 500 characters'; end if;
  if char_length(btrim(coalesce(p_category,''))) not between 1 and 48 then raise exception 'Choose a LIVE category'; end if;
  if p_cover_path is not null and split_part(p_cover_path,'/',1) <> v_user_id::text then raise exception 'LIVE cover must be in your creator folder'; end if;

  update public.live_rooms
  set title = btrim(p_title),
      description = coalesce(btrim(p_description),''),
      category = btrim(p_category),
      cover_path = p_cover_path
  where id = p_room_id
    and host_id = v_user_id
    and status = 'live';
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

create or replace function public.is_tikora_live_moderator(p_room_id uuid,p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1 from public.live_room_moderators m
    where m.room_id = p_room_id
      and m.user_id = coalesce(p_user_id,auth.uid())
  );
$$;

create or replace function public.can_view_tikora_live_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  select exists (
    select 1 from public.live_rooms r
    where r.id = p_room_id
      and (
        r.host_id = auth.uid()
        or public.is_tikora_live_room_member(r.id)
        or public.is_tikora_live_moderator(r.id,auth.uid())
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
$function$;

grant execute on function public.can_view_tikora_live_room(uuid) to anon, authenticated;

create or replace function public.get_tikora_live_moderators(p_room_id uuid)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  granted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare v_host_id uuid;
begin
  select host_id into v_host_id from public.live_rooms where id = p_room_id and status = 'live';
  if v_host_id is null or (v_host_id <> auth.uid() and not public.is_tikora_live_moderator(p_room_id,auth.uid())) then
    raise exception 'Only the LIVE host and moderators can view moderator access';
  end if;
  return query
    select m.user_id,p.username,p.display_name,p.avatar_url,m.created_at
    from public.live_room_moderators m
    join public.profiles p on p.id = m.user_id
    where m.room_id = p_room_id
    order by m.created_at asc;
end;
$$;

create or replace function public.add_tikora_live_moderator(p_room_id uuid,p_username text)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_host_id uuid; v_target uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id into v_host_id from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;
  if v_host_id is null or v_host_id <> auth.uid() then raise exception 'Only the LIVE host can appoint moderators'; end if;
  if p_username is null or char_length(btrim(p_username)) not between 3 and 24 then raise exception 'Enter a valid Tikora username'; end if;
  select id into v_target from public.profiles where lower(username) = lower(regexp_replace(btrim(p_username),'^@',''));
  if v_target is null then raise exception 'Tikora creator not found'; end if;
  if v_target = v_host_id then raise exception 'The LIVE host already has full room permissions'; end if;
  if exists (select 1 from public.live_participants p where p.room_id = p_room_id and p.user_id = v_target and p.role = 'co_host')
    or exists (select 1 from public.live_guest_participants g where g.room_id = p_room_id and g.user_id = v_target) then
    raise exception 'A Co-Host or Multi-Guest participant cannot be assigned a second room role';
  end if;
  insert into public.live_room_moderators(room_id,user_id,granted_by)
  values (p_room_id,v_target,auth.uid())
  on conflict (room_id,user_id) do update set granted_by = auth.uid();
  return v_target;
end;
$$;

create or replace function public.remove_tikora_live_moderator(p_room_id uuid,p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_host_id uuid; v_deleted integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id into v_host_id from public.live_rooms where id = p_room_id and status = 'live';
  if v_host_id is null or v_host_id <> auth.uid() then raise exception 'Only the LIVE host can revoke moderator access'; end if;
  delete from public.live_room_moderators where room_id = p_room_id and user_id = p_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$$;

create or replace function public.update_tikora_live_chat_controls(
  p_room_id uuid,
  p_slow_mode_seconds integer default 0,
  p_followers_only boolean default false,
  p_word_filter text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_host_id uuid; v_words text[];
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_slow_mode_seconds is null or p_slow_mode_seconds not between 0 and 120 then raise exception 'Slow mode must be between 0 and 120 seconds'; end if;
  if cardinality(coalesce(p_word_filter,'{}')) > 50 then raise exception 'Add no more than 50 filtered words'; end if;
  select host_id into v_host_id from public.live_rooms where id = p_room_id and status = 'live' for update;
  if v_host_id is null or v_host_id <> auth.uid() then raise exception 'Only the LIVE host can change chat safety controls'; end if;

  select coalesce(array_agg(word),'{}'::text[]) into v_words
  from (
    select distinct left(lower(btrim(word)),40) as word
    from unnest(coalesce(p_word_filter,'{}')) as raw(word)
    where char_length(btrim(word)) between 1 and 40
    limit 50
  ) filtered;

  update public.live_rooms
  set chat_slow_mode_seconds = p_slow_mode_seconds,
      followers_only_chat = coalesce(p_followers_only,false),
      chat_word_filter = v_words
  where id = p_room_id and host_id = auth.uid();

  return jsonb_build_object(
    'slow_mode_seconds',p_slow_mode_seconds,
    'followers_only_chat',coalesce(p_followers_only,false),
    'filtered_word_count',cardinality(v_words)
  );
end;
$$;

create or replace function public.moderate_tikora_live_chat_message(p_message_id uuid,p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_room_id uuid; v_host_id uuid; v_affected integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_action is null or p_action not in ('remove','pin','unpin') then raise exception 'Unsupported moderation action'; end if;
  select m.room_id into v_room_id
  from public.live_chat_messages m
  where m.id = p_message_id and m.deleted_at is null;
  if v_room_id is null then raise exception 'LIVE chat message not found'; end if;

  -- Serialize room-level pin state before taking the message-row lock.
  perform 1 from public.live_rooms
  where id = v_room_id and status = 'live'
  for update;
  if not found then raise exception 'LIVE room is not active'; end if;

  select host_id into v_host_id from public.live_rooms where id = v_room_id;
  if v_host_id <> auth.uid() and not public.is_tikora_live_moderator(v_room_id,auth.uid()) then
    raise exception 'Only the LIVE host or an appointed moderator can moderate chat';
  end if;

  perform 1 from public.live_chat_messages
  where id = p_message_id and room_id = v_room_id and deleted_at is null
  for update;
  if not found then raise exception 'LIVE chat message not found'; end if;
  if p_action = 'pin' then
    update public.live_chat_messages set is_pinned = false
    where room_id = v_room_id and is_pinned = true and id <> p_message_id and deleted_at is null;
    update public.live_chat_messages set is_pinned = true
    where id = p_message_id and deleted_at is null;
  elsif p_action = 'unpin' then
    update public.live_chat_messages set is_pinned = false
    where id = p_message_id and deleted_at is null;
  else
    update public.live_chat_messages
    set deleted_at = now(), deleted_by = auth.uid(), is_pinned = false
    where id = p_message_id and deleted_at is null;
  end if;
  get diagnostics v_affected = row_count;
  if v_affected <> 1 then raise exception 'LIVE chat message could not be moderated'; end if;

  insert into public.live_chat_moderation_events(room_id,message_id,action,actor_id)
  values (v_room_id,p_message_id,p_action,auth.uid());

  return true;
end;
$$;

create or replace function public.enforce_tikora_live_chat_controls()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_status text;
  v_comments_enabled boolean;
  v_slow_mode smallint;
  v_followers_only boolean;
  v_words text[];
  v_exempt boolean;
  v_last_message timestamptz;
  v_word text;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'LIVE chat messages must be sent from your authenticated account';
  end if;

  select host_id,status,comments_enabled,chat_slow_mode_seconds,followers_only_chat,chat_word_filter
    into v_host_id,v_status,v_comments_enabled,v_slow_mode,v_followers_only,v_words
  from public.live_rooms where id = new.room_id;

  if v_host_id is null or v_status <> 'live' then raise exception 'LIVE room is not active'; end if;
  if not coalesce(v_comments_enabled,true) then raise exception 'LIVE comments are disabled by the host'; end if;
  if not public.can_view_tikora_live_room(new.room_id) then raise exception 'You are not allowed to chat in this LIVE'; end if;

  v_exempt := new.user_id = v_host_id
    or public.is_tikora_live_moderator(new.room_id,new.user_id)
    or exists (select 1 from public.live_participants p where p.room_id = new.room_id and p.user_id = new.user_id)
    or exists (select 1 from public.live_guest_participants g where g.room_id = new.room_id and g.user_id = new.user_id);

  if v_followers_only and not v_exempt and not exists (
    select 1 from public.follows f
    where f.follower_id = new.user_id and f.followed_id = v_host_id
  ) then
    raise exception 'Only followers can chat in this LIVE';
  end if;

  if not v_exempt and coalesce(v_slow_mode,0) > 0 then
    select max(m.created_at) into v_last_message
    from public.live_chat_messages m
    where m.room_id = new.room_id and m.user_id = new.user_id;
    if v_last_message is not null and v_last_message > now() - make_interval(secs => v_slow_mode::integer) then
      raise exception 'LIVE slow mode is enabled. Wait % seconds between messages', v_slow_mode;
    end if;
  end if;

  if not v_exempt then
    foreach v_word in array coalesce(v_words,'{}'::text[]) loop
      if char_length(v_word) > 0 and position(lower(v_word) in lower(new.body)) > 0 then
        raise exception 'Your message contains a word filtered by the LIVE host';
      end if;
    end loop;
  end if;

  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists tikora_live_chat_safety_before_insert on public.live_chat_messages;
create trigger tikora_live_chat_safety_before_insert
before insert on public.live_chat_messages
for each row execute function public.enforce_tikora_live_chat_controls();

drop policy if exists "authenticated viewers send LIVE chat as themselves" on public.live_chat_messages;
drop policy if exists "authenticated viewers send LIVE chat when enabled" on public.live_chat_messages;
drop policy if exists "LIVE chat is visible to room viewers" on public.live_chat_messages;

create policy "LIVE chat is visible to room viewers"
  on public.live_chat_messages for select to authenticated
  using (
    public.can_view_tikora_live_room(room_id)
    and (
      deleted_at is null
      or user_id = (select auth.uid())
      or exists (
        select 1 from public.live_rooms r
        where r.id = room_id and r.host_id = (select auth.uid())
      )
      or public.is_tikora_live_moderator(room_id,(select auth.uid()))
    )
  );

create policy "Authenticated members send LIVE chat through room controls"
  on public.live_chat_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_view_tikora_live_room(room_id)
    and exists (
      select 1 from public.live_rooms r
      where r.id = room_id and r.status = 'live' and coalesce(r.comments_enabled,true)
    )
  );

create or replace function public.record_tikora_live_broadcast_share(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.can_view_tikora_live_room(p_room_id) then raise exception 'You are not allowed to view this LIVE'; end if;
  insert into public.live_broadcast_analytics_events(room_id,actor_id,event_type)
  select id,auth.uid(),'share' from public.live_rooms
  where id = p_room_id and status = 'live';
  return found;
end;
$$;

create or replace function public.capture_tikora_live_concurrency_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_concurrent integer; v_minute timestamptz;
begin
  select count(*)::integer into v_concurrent
  from public.live_room_viewer_activity a
  where a.room_id = new.room_id
    and a.last_heartbeat_at >= now() - interval '90 seconds';
  v_minute := date_trunc('minute',now());
  insert into public.live_room_analytics_snapshots(room_id,minute_started_at,peak_concurrent_viewers)
  values (new.room_id,v_minute,v_concurrent)
  on conflict (room_id,minute_started_at) do update
  set peak_concurrent_viewers = greatest(
        public.live_room_analytics_snapshots.peak_concurrent_viewers,
        excluded.peak_concurrent_viewers
      ),
      updated_at = now();
  return new;
end;
$$;

drop trigger if exists tikora_capture_live_concurrency_snapshot on public.live_room_viewer_activity;
drop trigger if exists tikora_capture_live_concurrency_snapshot_update on public.live_room_viewer_activity;

create trigger tikora_capture_live_concurrency_snapshot
after insert on public.live_room_viewer_activity
for each row execute function public.capture_tikora_live_concurrency_snapshot();

create trigger tikora_capture_live_concurrency_snapshot_update
after update of last_heartbeat_at on public.live_room_viewer_activity
for each row execute function public.capture_tikora_live_concurrency_snapshot();

create or replace function public.get_tikora_live_analytics(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_started_at timestamptz;
  v_ended_at timestamptz;
  v_unique bigint;
  v_concurrent bigint;
  v_peak bigint;
  v_watch bigint;
  v_average bigint;
  v_gift_coins bigint;
  v_gift_count bigint;
  v_comments bigint;
  v_reactions bigint;
  v_shares bigint;
  v_is_pro boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select host_id,started_at,ended_at into v_host_id,v_started_at,v_ended_at
  from public.live_rooms where id = p_room_id;
  if v_host_id is null then raise exception 'LIVE room not found'; end if;
  if v_host_id <> auth.uid() and not public.is_tikora_live_moderator(p_room_id,auth.uid()) then
    raise exception 'Only the LIVE host and moderators can view broadcast analytics';
  end if;

  select count(*),coalesce(sum(watch_seconds),0)
    into v_unique,v_watch
  from public.live_room_viewer_activity where room_id = p_room_id;

  select count(*) into v_concurrent
  from public.live_room_viewer_activity
  where room_id = p_room_id and last_heartbeat_at >= now() - interval '90 seconds';

  select coalesce(max(peak_concurrent_viewers),0) into v_peak
  from public.live_room_analytics_snapshots where room_id = p_room_id;

  select coalesce(sum(coins_spent),0),coalesce(sum(quantity),0)
    into v_gift_coins,v_gift_count
  from public.gift_events where room_id = p_room_id;

  select count(*) into v_comments
  from public.live_chat_messages
  where room_id = p_room_id and deleted_at is null;

  select coalesce(sum(likes_awarded),0) into v_reactions
  from public.live_room_viewer_engagement_windows
  where room_id = p_room_id;

  select count(*) into v_shares
  from public.live_broadcast_analytics_events
  where room_id = p_room_id and event_type = 'share';

  v_average := case when v_unique > 0 then floor(v_watch::numeric / v_unique)::bigint else 0 end;
  v_is_pro := public.is_tikora_live_pro(v_host_id);

  return jsonb_build_object(
    'unique_viewers',v_unique,
    'concurrent_viewers',v_concurrent,
    'peak_concurrent_viewers',v_peak,
    'total_watch_seconds',v_watch,
    'average_watch_seconds',v_average,
    'gift_coins',v_gift_coins,
    'gift_count',v_gift_count,
    'chat_messages',v_comments,
    'reactions',v_reactions,
    'shares',v_shares,
    'duration_seconds',case when v_started_at is null then 0 else greatest(0,floor(extract(epoch from (coalesce(v_ended_at,now()) - v_started_at)))::bigint) end,
    'live_pro',v_is_pro
  );
end;
$$;

create or replace function public.dispatch_tikora_live_schedule_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_sent integer;
begin
  with due as (
    update public.live_broadcast_schedules s
    set reminder_notifications_sent_at = now(), updated_at = now()
    where s.status = 'scheduled'
      and s.scheduled_at > now()
      and s.scheduled_at <= now() + interval '10 minutes'
      and s.reminder_notifications_sent_at is null
    returning s.id,s.host_id,s.title,s.scheduled_at
  ),
  recipients as (
    select d.id,d.host_id,d.title,d.scheduled_at,r.user_id
    from due d
    join public.live_schedule_reminders r on r.schedule_id = d.id
    union
    select d.id,d.host_id,d.title,d.scheduled_at,f.follower_id
    from due d
    join public.live_broadcast_schedules s on s.id = d.id
      and s.notify_followers = true
      and s.audience in ('public','followers')
    join public.follows f on f.followed_id = d.host_id
  )
  insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
  select
    r.user_id,
    'live_broadcast_reminder',
    'Upcoming LIVE in 10 minutes',
    r.title || ' is scheduled to start soon.',
    r.id
  from recipients r
  where r.user_id <> r.host_id;
  get diagnostics v_sent = row_count;
  return v_sent;
end;
$$;

create or replace function public.notify_tikora_live_schedule_started()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_schedule public.live_broadcast_schedules%rowtype;
begin
  if new.status = 'live'
    and new.broadcast_schedule_id is not null
    and (old.status is distinct from 'live' or old.broadcast_schedule_id is distinct from new.broadcast_schedule_id) then
    update public.live_broadcast_schedules
    set status = 'live',
        linked_room_id = new.id,
        started_notifications_sent_at = now(),
        updated_at = now()
    where id = new.broadcast_schedule_id
      and host_id = new.host_id
      and status = 'scheduled'
    returning * into v_schedule;

    if found then
      insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
      select distinct recipients.user_id,
        'live_broadcast_started',
        'A LIVE you follow is now on air',
        v_schedule.title || ' is live now.',
        v_schedule.id
      from (
        select r.user_id
        from public.live_schedule_reminders r
        where r.schedule_id = v_schedule.id
        union
        select f.follower_id
        from public.follows f
        where f.followed_id = v_schedule.host_id
          and v_schedule.notify_followers = true
          and v_schedule.audience in ('public','followers')
      ) recipients
      where recipients.user_id <> v_schedule.host_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tikora_notify_live_schedule_started on public.live_rooms;
create trigger tikora_notify_live_schedule_started
after update of status, broadcast_schedule_id on public.live_rooms
for each row execute function public.notify_tikora_live_schedule_started();

create or replace function public.link_tikora_live_broadcast_schedule(p_schedule_id uuid,p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_schedule public.live_broadcast_schedules%rowtype;
  v_updated integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_schedule
  from public.live_broadcast_schedules
  where id = p_schedule_id and host_id = auth.uid() and status = 'scheduled'
  for update;
  if not found then raise exception 'This scheduled LIVE is no longer available'; end if;

  update public.live_rooms
  set broadcast_schedule_id = v_schedule.id,
      title = v_schedule.title,
      description = v_schedule.description,
      category = v_schedule.category,
      cover_path = v_schedule.cover_path
  where id = p_room_id and host_id = auth.uid() and status = 'live';
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then raise exception 'Start your LIVE room before linking its schedule'; end if;
  return true;
end;
$function$;

create or replace function public.end_tikora_live_broadcast_schedule()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if new.status = 'ended' and old.status is distinct from 'ended' and new.broadcast_schedule_id is not null then
    update public.live_broadcast_schedules
    set status = 'ended', updated_at = now()
    where id = new.broadcast_schedule_id and host_id = new.host_id and status = 'live';
  end if;
  return new;
end;
$$;

drop trigger if exists tikora_end_live_broadcast_schedule on public.live_rooms;
create trigger tikora_end_live_broadcast_schedule
after update of status on public.live_rooms
for each row execute function public.end_tikora_live_broadcast_schedule();

revoke all on function public.schedule_tikora_live_broadcast(text,text,text,text,timestamptz,boolean,text) from public,anon;
grant execute on function public.schedule_tikora_live_broadcast(text,text,text,text,timestamptz,boolean,text) to authenticated;
revoke all on function public.cancel_tikora_live_broadcast_schedule(uuid) from public,anon;
grant execute on function public.cancel_tikora_live_broadcast_schedule(uuid) to authenticated;
revoke all on function public.set_tikora_live_schedule_reminder(uuid,boolean) from public,anon;
grant execute on function public.set_tikora_live_schedule_reminder(uuid,boolean) to authenticated;
revoke all on function public.get_tikora_live_scheduled_broadcasts(integer) from public,anon;
grant execute on function public.get_tikora_live_scheduled_broadcasts(integer) to authenticated;
revoke all on function public.update_tikora_live_broadcast_metadata(uuid,text,text,text,text) from public,anon;
grant execute on function public.update_tikora_live_broadcast_metadata(uuid,text,text,text,text) to authenticated;
revoke all on function public.is_tikora_live_moderator(uuid,uuid) from public,anon;
grant execute on function public.is_tikora_live_moderator(uuid,uuid) to authenticated;
revoke all on function public.get_tikora_live_moderators(uuid) from public,anon;
grant execute on function public.get_tikora_live_moderators(uuid) to authenticated;
revoke all on function public.add_tikora_live_moderator(uuid,text) from public,anon;
grant execute on function public.add_tikora_live_moderator(uuid,text) to authenticated;
revoke all on function public.remove_tikora_live_moderator(uuid,uuid) from public,anon;
grant execute on function public.remove_tikora_live_moderator(uuid,uuid) to authenticated;
revoke all on function public.update_tikora_live_chat_controls(uuid,integer,boolean,text[]) from public,anon;
grant execute on function public.update_tikora_live_chat_controls(uuid,integer,boolean,text[]) to authenticated;
revoke all on function public.moderate_tikora_live_chat_message(uuid,text) from public,anon;
grant execute on function public.moderate_tikora_live_chat_message(uuid,text) to authenticated;
revoke all on function public.record_tikora_live_broadcast_share(uuid) from public,anon;
grant execute on function public.record_tikora_live_broadcast_share(uuid) to authenticated;
revoke all on function public.get_tikora_live_analytics(uuid) from public,anon;
grant execute on function public.get_tikora_live_analytics(uuid) to authenticated;
revoke all on function public.link_tikora_live_broadcast_schedule(uuid,uuid) from public,anon;
grant execute on function public.link_tikora_live_broadcast_schedule(uuid,uuid) to authenticated;
revoke all on function public.dispatch_tikora_live_schedule_reminders() from public,anon,authenticated;
grant execute on function public.dispatch_tikora_live_schedule_reminders() to postgres;

do $$
declare v_job_id bigint;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    select jobid into v_job_id from cron.job where jobname = 'tikora-live-schedule-reminders' limit 1;
    if v_job_id is not null then perform cron.unschedule(v_job_id); end if;
    perform cron.schedule(
      'tikora-live-schedule-reminders',
      '* * * * *',
      'select public.dispatch_tikora_live_schedule_reminders();'
    );
  end if;
exception
  when undefined_table or undefined_function or insufficient_privilege then
    raise notice 'LIVE schedule reminder cron was not installed; schedule reminders remain available through the database RPCs.';
end;
$$;

comment on table public.live_broadcast_schedules is
  'Creator-owned future LIVE events with audience visibility, optional cover, reminder subscriptions and live-room linkage.';
comment on table public.live_room_moderators is
  'Room-scoped moderator membership; distinct from independent Co-Hosts and Multi-Guest publishers.';
comment on function public.get_tikora_live_analytics(uuid) is
  'Host/moderator analytics aggregated from server-recorded viewer heartbeats, gift ledger, chat, engagement and share events.';
comment on function public.enforce_tikora_live_chat_controls() is
  'Server-authoritative LIVE chat safety gate for audience, comments, slow mode and creator-configured blocked words.';

commit;
