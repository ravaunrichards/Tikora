-- Tikora daily creator rankings, retained ranking history, and Popular LIVE discovery.
-- Apply after 018_live_participation_hardening.sql.
-- Daily points are the gift coins received by a creator during each UTC date.
-- Existing weekly league_scores remain the source for League standings.

create table if not exists public.tikora_daily_creator_scores (
  ranking_date date not null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  points bigint not null default 0 check (points >= 0),
  gift_count bigint not null default 0 check (gift_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (ranking_date, creator_id)
);

create index if not exists tikora_daily_creator_scores_rank_idx
  on public.tikora_daily_creator_scores(ranking_date, points desc, gift_count desc);

alter table public.tikora_daily_creator_scores enable row level security;
revoke all on public.tikora_daily_creator_scores from public, anon, authenticated;

create or replace function public.record_tikora_daily_creator_score()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  insert into public.tikora_daily_creator_scores (
    ranking_date, creator_id, points, gift_count, updated_at
  )
  values (
    (new.created_at at time zone 'UTC')::date,
    new.recipient_id,
    new.coins_spent,
    new.quantity,
    now()
  )
  on conflict (ranking_date, creator_id) do update
  set points = public.tikora_daily_creator_scores.points + excluded.points,
      gift_count = public.tikora_daily_creator_scores.gift_count + excluded.gift_count,
      updated_at = now();

  return new;
end;
$$;

drop trigger if exists tikora_record_daily_creator_score on public.gift_events;
create trigger tikora_record_daily_creator_score
after insert on public.gift_events
for each row execute function public.record_tikora_daily_creator_score();

revoke all on function public.record_tikora_daily_creator_score() from public, anon, authenticated;

create or replace function public.get_tikora_daily_creator_ranking(
  p_ranking_date date default (timezone('UTC', now()))::date,
  p_limit integer default 50
)
returns table (
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  total_points bigint,
  gift_count bigint,
  ranking_position bigint
)
language sql
security definer
stable
set search_path = ''
set row_security = off
as $$
  with ranked as (
    select
      s.creator_id,
      coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
      p.username,
      p.avatar_url,
      s.points as total_points,
      s.gift_count,
      row_number() over (
        order by s.points desc, s.gift_count desc, s.updated_at asc, p.username asc
      ) as ranking_position
    from public.tikora_daily_creator_scores s
    join public.profiles p on p.id = s.creator_id
    where s.ranking_date = coalesce(p_ranking_date, (timezone('UTC', now()))::date)
  )
  select r.creator_id, r.display_name, r.username, r.avatar_url,
    r.total_points, r.gift_count, r.ranking_position
  from ranked r
  order by r.ranking_position
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

revoke all on function public.get_tikora_daily_creator_ranking(date,integer) from public;
grant execute on function public.get_tikora_daily_creator_ranking(date,integer) to anon, authenticated;

create or replace function public.get_tikora_league_rankings(
  p_cycle_start date default date_trunc('week', timezone('UTC', now()))::date,
  p_limit integer default 50
)
returns table (
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  total_points bigint,
  ranking_position bigint
)
language sql
security definer
stable
set search_path = ''
set row_security = off
as $$
  with ranked as (
    select
      s.user_id as creator_id,
      coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
      p.username,
      p.avatar_url,
      s.points as total_points,
      row_number() over (
        order by s.points desc, s.updated_at asc, p.username asc
      ) as ranking_position
    from public.league_scores s
    join public.profiles p on p.id = s.user_id
    where s.cycle_start = coalesce(
      p_cycle_start,
      date_trunc('week', timezone('UTC', now()))::date
    )
  )
  select r.creator_id, r.display_name, r.username, r.avatar_url,
    r.total_points, r.ranking_position
  from ranked r
  order by r.ranking_position
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

revoke all on function public.get_tikora_league_rankings(date,integer) from public;
grant execute on function public.get_tikora_league_rankings(date,integer) to anon, authenticated;

create or replace function public.get_tikora_ranking_history(
  p_days integer default 7,
  p_limit integer default 3
)
returns table (
  ranking_date date,
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  total_points bigint,
  gift_count bigint,
  ranking_position bigint
)
language sql
security definer
stable
set search_path = ''
set row_security = off
as $$
  with ranked as (
    select
      s.ranking_date,
      s.creator_id,
      coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
      p.username,
      p.avatar_url,
      s.points as total_points,
      s.gift_count,
      row_number() over (
        partition by s.ranking_date
        order by s.points desc, s.gift_count desc, s.updated_at asc, p.username asc
      ) as ranking_position
    from public.tikora_daily_creator_scores s
    join public.profiles p on p.id = s.creator_id
    where s.ranking_date between
      (timezone('UTC', now()))::date - (greatest(1, least(coalesce(p_days, 7), 30)) - 1)
      and (timezone('UTC', now()))::date
  )
  select r.ranking_date, r.creator_id, r.display_name, r.username,
    r.avatar_url, r.total_points, r.gift_count, r.ranking_position
  from ranked r
  where r.ranking_position <= greatest(1, least(coalesce(p_limit, 3), 20))
  order by r.ranking_date desc, r.ranking_position;
$$;

revoke all on function public.get_tikora_ranking_history(integer,integer) from public;
grant execute on function public.get_tikora_ranking_history(integer,integer) to anon, authenticated;

create or replace function public.get_tikora_ranking_next_update()
returns timestamptz
language sql
security definer
stable
set search_path = ''
set row_security = off
as $$
  select timezone(
    'UTC',
    date_trunc('day', timezone('UTC', now())) + interval '1 day'
  );
$$;

revoke all on function public.get_tikora_ranking_next_update() from public;
grant execute on function public.get_tikora_ranking_next_update() to anon, authenticated;

-- Public LIVE discovery intentionally returns public rooms only. Viewer activity
-- is aggregated server-side so callers never receive private heartbeat records.
create or replace function public.get_tikora_popular_live_rooms(
  p_limit integer default 24
)
returns table (
  id uuid,
  room_name text,
  title text,
  mode text,
  audience text,
  host_id uuid,
  started_at timestamptz,
  multi_guest_layout text,
  cohost_format text,
  cohost_enabled boolean,
  viewer_count bigint,
  host_username text,
  host_display_name text,
  host_avatar_url text
)
language sql
security definer
stable
set search_path = ''
set row_security = off
as $$
  with active_viewers as (
    select a.room_id, count(*)::bigint as viewer_count
    from public.live_room_viewer_activity a
    where a.last_heartbeat_at >= now() - interval '2 minutes'
    group by a.room_id
  )
  select
    r.id,
    r.room_name,
    r.title,
    r.mode,
    r.audience,
    r.host_id,
    coalesce(r.started_at, r.created_at) as started_at,
    r.multi_guest_layout,
    r.cohost_format,
    r.cohost_enabled,
    coalesce(v.viewer_count, 0)::bigint as viewer_count,
    p.username as host_username,
    coalesce(p.display_name, p.username, 'Tikora creator') as host_display_name,
    p.avatar_url as host_avatar_url
  from public.live_rooms r
  join public.profiles p on p.id = r.host_id
  left join active_viewers v on v.room_id = r.id
  where r.status = 'live'
    and r.audience = 'public'
  order by coalesce(v.viewer_count, 0) desc, coalesce(r.started_at, r.created_at) desc
  limit greatest(1, least(coalesce(p_limit, 24), 100));
$$;

revoke all on function public.get_tikora_popular_live_rooms(integer) from public;
grant execute on function public.get_tikora_popular_live_rooms(integer) to anon, authenticated;
