-- LIVE viewer rankings and creator-specific weekly Guardians.
-- Run after migrations 001-014. Guardian standings use only the exact
-- reference gift ID for Guardian's Pledge and are scoped to the LIVE host.

create table if not exists public.live_ranking_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  show_in_rankings boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.live_ranking_preferences enable row level security;
revoke all on public.live_ranking_preferences from public, anon;
grant select, insert, update on public.live_ranking_preferences to authenticated;

drop policy if exists "users read their own live ranking preference" on public.live_ranking_preferences;
create policy "users read their own live ranking preference"
  on public.live_ranking_preferences for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "users create their own live ranking preference" on public.live_ranking_preferences;
create policy "users create their own live ranking preference"
  on public.live_ranking_preferences for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users update their own live ranking preference" on public.live_ranking_preferences;
create policy "users update their own live ranking preference"
  on public.live_ranking_preferences for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- There is no date-of-birth or regional age-verification flow in the current
-- profile model. Only a trusted server/service-role workflow can mark a user
-- eligible to view Top Viewer rankings. Missing rows fail closed.
create table if not exists public.live_ranking_age_verification (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_eligible boolean not null default false,
  region_code text,
  verified_at timestamptz,
  verification_source text
);

alter table public.live_ranking_age_verification enable row level security;
revoke all on public.live_ranking_age_verification from public, anon, authenticated;
grant all on public.live_ranking_age_verification to service_role;

create table if not exists public.live_room_viewer_activity (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  watch_seconds bigint not null default 0 check (watch_seconds >= 0),
  last_heartbeat_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.live_room_viewer_engagement_windows (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  window_start timestamptz not null,
  likes_awarded smallint not null default 0 check (likes_awarded between 0 and 3),
  comments_awarded smallint not null default 0 check (comments_awarded between 0 and 3),
  primary key (room_id, user_id, window_start)
);

alter table public.live_room_viewer_activity enable row level security;
alter table public.live_room_viewer_engagement_windows enable row level security;
revoke all on public.live_room_viewer_activity from public, anon, authenticated;
revoke all on public.live_room_viewer_engagement_windows from public, anon, authenticated;

create index if not exists live_room_viewer_activity_room_watch_idx
  on public.live_room_viewer_activity(room_id, watch_seconds desc);
create index if not exists live_room_viewer_engagement_room_window_idx
  on public.live_room_viewer_engagement_windows(room_id, window_start);

create or replace function public.record_tikora_live_viewer_heartbeat(p_room_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_status text;
  v_watch_seconds bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select r.host_id, r.status into v_host_id, v_status
  from public.live_rooms r
  where r.id = p_room_id;

  if v_host_id is null or v_status <> 'live' then
    raise exception 'LIVE room is not active';
  end if;
  if not public.can_view_tikora_live_room(p_room_id) then
    raise exception 'You are not allowed to view this LIVE';
  end if;
  if auth.uid() = v_host_id
    or exists (select 1 from public.live_participants p where p.room_id = p_room_id and p.user_id = auth.uid())
    or exists (select 1 from public.live_guest_participants g where g.room_id = p_room_id and g.user_id = auth.uid()) then
    raise exception 'LIVE hosts and participants are not ranked as viewers';
  end if;

  insert into public.live_room_viewer_activity(room_id, user_id, watch_seconds, last_heartbeat_at)
  values (p_room_id, auth.uid(), 0, now())
  on conflict (room_id, user_id) do update
  set watch_seconds = public.live_room_viewer_activity.watch_seconds
      + case
          when now() - public.live_room_viewer_activity.last_heartbeat_at >= interval '20 seconds'
          then least(30, greatest(0, floor(extract(epoch from now() - public.live_room_viewer_activity.last_heartbeat_at))::bigint))
          else 0
        end,
      last_heartbeat_at = case
        when now() - public.live_room_viewer_activity.last_heartbeat_at >= interval '20 seconds'
        then now()
        else public.live_room_viewer_activity.last_heartbeat_at
      end
  returning watch_seconds into v_watch_seconds;

  return coalesce(v_watch_seconds, 0);
end;
$$;

revoke all on function public.record_tikora_live_viewer_heartbeat(uuid) from public, anon;
grant execute on function public.record_tikora_live_viewer_heartbeat(uuid) to authenticated;

create or replace function public.record_tikora_live_viewer_like(p_room_id uuid)
returns smallint
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_status text;
  v_window_start timestamptz;
  v_likes smallint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select r.host_id, r.status into v_host_id, v_status
  from public.live_rooms r
  where r.id = p_room_id;

  if v_host_id is null or v_status <> 'live' then raise exception 'LIVE room is not active'; end if;
  if not public.can_view_tikora_live_room(p_room_id) then raise exception 'You are not allowed to view this LIVE'; end if;
  if auth.uid() = v_host_id
    or exists (select 1 from public.live_participants p where p.room_id = p_room_id and p.user_id = auth.uid())
    or exists (select 1 from public.live_guest_participants g where g.room_id = p_room_id and g.user_id = auth.uid()) then
    raise exception 'LIVE hosts and participants are not ranked as viewers';
  end if;

  v_window_start := date_trunc('hour', now())
    + floor(extract(minute from now()) / 10)::integer * interval '10 minutes';

  insert into public.live_room_viewer_engagement_windows(
    room_id, user_id, window_start, likes_awarded
  )
  values (p_room_id, auth.uid(), v_window_start, 1)
  on conflict (room_id, user_id, window_start) do update
  set likes_awarded = least(3, public.live_room_viewer_engagement_windows.likes_awarded + 1)
  returning likes_awarded into v_likes;

  return coalesce(v_likes, 0);
end;
$$;

revoke all on function public.record_tikora_live_viewer_like(uuid) from public, anon;
grant execute on function public.record_tikora_live_viewer_like(uuid) to authenticated;

create or replace function public.record_tikora_live_chat_comment_point()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_window_start timestamptz;
begin
  if exists (select 1 from public.live_participants p where p.room_id = new.room_id and p.user_id = new.user_id)
    or exists (select 1 from public.live_guest_participants g where g.room_id = new.room_id and g.user_id = new.user_id) then
    return new;
  end if;

  -- Use server time rather than a client-supplied created_at value so viewers
  -- cannot manufacture additional scoring windows through direct inserts.
  v_window_start := date_trunc('hour', now())
    + floor(extract(minute from now()) / 10)::integer * interval '10 minutes';

  insert into public.live_room_viewer_engagement_windows(
    room_id, user_id, window_start, comments_awarded
  )
  values (new.room_id, new.user_id, v_window_start, 1)
  on conflict (room_id, user_id, window_start) do update
  set comments_awarded = least(3, public.live_room_viewer_engagement_windows.comments_awarded + 1);

  return new;
end;
$$;

drop trigger if exists tikora_live_viewer_comment_points on public.live_chat_messages;
create trigger tikora_live_viewer_comment_points
after insert on public.live_chat_messages
for each row execute function public.record_tikora_live_chat_comment_point();

revoke all on function public.record_tikora_live_chat_comment_point() from public, anon, authenticated;

create or replace function public.get_tikora_live_top_viewers(
  p_room_id uuid,
  p_limit integer default 10
)
returns table(
  viewer_id uuid,
  display_name text,
  username text,
  avatar_url text,
  avatar_path text,
  ranking_position bigint,
  total_points bigint,
  gift_coins bigint,
  like_points bigint,
  comment_points bigint,
  watch_seconds bigint
)
language plpgsql
security definer
stable
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_status text;
  v_age_eligible boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select r.host_id, r.status into v_host_id, v_status
  from public.live_rooms r
  where r.id = p_room_id;

  if v_host_id is null or v_status <> 'live' then raise exception 'LIVE room is not active'; end if;
  if not public.can_view_tikora_live_room(p_room_id) then raise exception 'You are not allowed to view this LIVE'; end if;

  select v.is_eligible into v_age_eligible
  from public.live_ranking_age_verification v
  where v.user_id = auth.uid();

  if not coalesce(v_age_eligible, false) then
    raise exception 'Top Viewer rankings require verified age eligibility for your region.';
  end if;

  return query
  with like_points as (
    select w.user_id, sum(w.likes_awarded)::bigint as points
    from public.live_room_viewer_engagement_windows w
    where w.room_id = p_room_id
    group by w.user_id
  ),
  comment_points as (
    select w.user_id, sum(w.comments_awarded)::bigint as points
    from public.live_room_viewer_engagement_windows w
    where w.room_id = p_room_id
    group by w.user_id
  ),
  gift_points as (
    select e.sender_id as user_id, sum(e.coins_spent)::bigint as points
    from public.gift_events e
    where e.room_id = p_room_id
    group by e.sender_id
  ),
  viewer_ids as (
    select a.user_id from public.live_room_viewer_activity a where a.room_id = p_room_id
    union select l.user_id from like_points l
    union select c.user_id from comment_points c
    union select g.user_id from gift_points g
  ),
  scored as (
    select v.user_id,
      coalesce(p.display_name, p.username, 'Tikora viewer') as display_name,
      coalesce(p.username, 'viewer') as username,
      p.avatar_url,
      p.avatar_path,
      coalesce(g.points, 0)::bigint as gift_coins,
      coalesce(l.points, 0)::bigint as like_points,
      coalesce(c.points, 0)::bigint as comment_points,
      coalesce(a.watch_seconds, 0)::bigint as watch_seconds
    from viewer_ids v
    join public.profiles p on p.id = v.user_id
    left join gift_points g on g.user_id = v.user_id
    left join like_points l on l.user_id = v.user_id
    left join comment_points c on c.user_id = v.user_id
    left join public.live_room_viewer_activity a
      on a.room_id = p_room_id and a.user_id = v.user_id
    left join public.live_ranking_preferences pref on pref.user_id = v.user_id
    where coalesce(pref.show_in_rankings, true) = true
      and v.user_id <> v_host_id
      and not exists (
        select 1 from public.live_participants participants
        where participants.room_id = p_room_id and participants.user_id = v.user_id
      )
      and not exists (
        select 1 from public.live_guest_participants guests
        where guests.room_id = p_room_id and guests.user_id = v.user_id
      )
  ),
  ranked as (
    select s.*,
      (s.gift_coins + s.like_points + s.comment_points)::bigint as total_points,
      row_number() over (
        order by (s.gift_coins + s.like_points + s.comment_points) desc,
          s.watch_seconds desc, s.gift_coins desc, s.display_name asc
      ) as ranking_position
    from scored s
  )
  select r.user_id, r.display_name, r.username, r.avatar_url, r.avatar_path,
    r.ranking_position, r.total_points, r.gift_coins, r.like_points,
    r.comment_points, r.watch_seconds
  from ranked r
  order by r.ranking_position
  limit greatest(1, least(coalesce(p_limit, 10), 99));
end;
$$;

revoke all on function public.get_tikora_live_top_viewers(uuid,integer) from public, anon;
grant execute on function public.get_tikora_live_top_viewers(uuid,integer) to authenticated;

create or replace function public.get_tikora_live_guardian_leaderboard(
  p_room_id uuid,
  p_limit integer default 10
)
returns table(
  creator_id uuid,
  creator_display_name text,
  gifter_id uuid,
  gifter_display_name text,
  gifter_username text,
  pledges_sent bigint,
  week_start timestamptz,
  week_end timestamptz,
  ranking_position bigint
)
language plpgsql
security definer
stable
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_creator_name text;
  v_week_start timestamptz;
  v_week_end timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select r.host_id, coalesce(p.display_name, p.username, 'Tikora creator')
    into v_host_id, v_creator_name
  from public.live_rooms r
  join public.profiles p on p.id = r.host_id
  where r.id = p_room_id;

  if v_host_id is null then raise exception 'LIVE room was not found'; end if;
  if not public.can_view_tikora_live_room(p_room_id) then
    raise exception 'You are not allowed to view this LIVE';
  end if;

  -- The supplied LIVE ranking reference uses UTC-5 timing; Jamaica is UTC-5 year-round.
  v_week_start := date_trunc('week', timezone('America/Jamaica', now())) at time zone 'America/Jamaica';
  v_week_end := v_week_start + interval '7 days';

  return query
  with pledge_counts as (
    select e.sender_id as user_id, sum(e.quantity)::bigint as pledges_sent,
      min(e.created_at) as first_pledge_at
    from public.gift_events e
    join public.live_rooms source_room on source_room.id = e.room_id
    where source_room.host_id = v_host_id
      and e.recipient_id = v_host_id
      and e.sender_id <> v_host_id
      and not exists (
        select 1 from public.live_participants participants
        where participants.room_id = e.room_id
          and participants.user_id = e.sender_id
      )
      and not exists (
        select 1 from public.live_guest_participants guests
        where guests.room_id = e.room_id
          and guests.user_id = e.sender_id
      )
      and e.gift_id = 'ref-guardian-s-pledge-4999'
      and e.created_at >= v_week_start
      and e.created_at < v_week_end
    group by e.sender_id
  ),
  ranked as (
    select c.user_id, p.display_name, p.username, c.pledges_sent,
      row_number() over (order by c.pledges_sent desc, c.first_pledge_at asc, c.user_id asc) as position
    from pledge_counts c
    join public.profiles p on p.id = c.user_id
    left join public.live_ranking_preferences pref on pref.user_id = c.user_id
    where coalesce(pref.show_in_rankings, true) = true
  ),
  output_rows as (
    select v_host_id as creator_id, v_creator_name as creator_display_name,
      r.user_id as gifter_id, r.display_name as gifter_display_name,
      r.username as gifter_username, r.pledges_sent,
      v_week_start as week_start, v_week_end as week_end,
      r.position as ranking_position
    from ranked r
    where r.position <= greatest(1, least(coalesce(p_limit, 10), 99))
    union all
    select v_host_id, v_creator_name, null::uuid, null::text, null::text,
      0::bigint, v_week_start, v_week_end, 0::bigint
    where not exists (select 1 from ranked)
  )
  select * from output_rows
  order by ranking_position;
end;
$$;

revoke all on function public.get_tikora_live_guardian_leaderboard(uuid,integer) from public, anon;
grant execute on function public.get_tikora_live_guardian_leaderboard(uuid,integer) to authenticated;

comment on table public.live_ranking_age_verification is
  'Trusted server-side age eligibility for LIVE Top Viewer rankings. Missing records are not eligible; clients cannot read or modify this table.';
comment on function public.get_tikora_live_guardian_leaderboard(uuid,integer) is
  'Weekly creator-specific Guardian ranking. Only gift_events for recipient=LIVE host and gift_id=ref-guardian-s-pledge-4999 count. The week starts Monday at 00:00 Jamaica time (UTC-5).';
