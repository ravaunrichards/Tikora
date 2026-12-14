-- Daily creator rankings, weekly League standings and public Popular LIVE discovery.
-- All daily boundaries use Jamaica time. Gift points continue to be written by
-- the existing atomic send_gift RPC; this migration does not alter wallet logic.

create index if not exists gift_events_created_recipient_idx
  on public.gift_events(created_at desc, recipient_id)
  include (coins_spent, quantity);

create index if not exists live_room_viewer_activity_recent_idx
  on public.live_room_viewer_activity(room_id, last_heartbeat_at desc);

create or replace function public.get_tikora_daily_creator_rankings(
  p_limit integer default 100
)
returns table (
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  gift_coins bigint,
  gift_count bigint,
  ranking_position bigint,
  ranking_date date,
  next_update_at timestamptz
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  with bounds as (
    select (now() at time zone 'America/Jamaica')::date as today
  ),
  scores as (
    select
      e.recipient_id as creator_id,
      sum(e.coins_spent)::bigint as gift_coins,
      sum(e.quantity)::bigint as gift_count,
      min(e.created_at) as first_gift_at
    from public.gift_events e
    cross join bounds b
    where e.created_at >= (b.today::timestamp at time zone 'America/Jamaica')
      and e.created_at < ((b.today + 1)::timestamp at time zone 'America/Jamaica')
    group by e.recipient_id
  ),
  ranked as (
    select
      s.*,
      row_number() over (
        order by s.gift_coins desc, s.gift_count desc, s.first_gift_at asc, s.creator_id asc
      ) as ranking_position
    from scores s
  )
  select
    r.creator_id,
    coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
    coalesce(p.username, 'creator') as username,
    p.avatar_url,
    r.gift_coins,
    r.gift_count,
    r.ranking_position,
    b.today as ranking_date,
    ((b.today + 1)::timestamp at time zone 'America/Jamaica') as next_update_at
  from ranked r
  join public.profiles p on p.id = r.creator_id
  cross join bounds b
  where r.ranking_position <= greatest(1, least(coalesce(p_limit, 100), 100))
  order by r.ranking_position;
$$;

revoke all on function public.get_tikora_daily_creator_rankings(integer) from public;
grant execute on function public.get_tikora_daily_creator_rankings(integer) to anon, authenticated;

create or replace function public.get_tikora_daily_creator_ranking_history(
  p_days integer default 7,
  p_limit integer default 10
)
returns table (
  ranking_date date,
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  gift_coins bigint,
  gift_count bigint,
  ranking_position bigint
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  with bounds as (
    select
      (now() at time zone 'America/Jamaica')::date as today,
      greatest(1, least(coalesce(p_days, 7), 30)) as days_back
  ),
  scores as (
    select
      (e.created_at at time zone 'America/Jamaica')::date as ranking_date,
      e.recipient_id as creator_id,
      sum(e.coins_spent)::bigint as gift_coins,
      sum(e.quantity)::bigint as gift_count,
      min(e.created_at) as first_gift_at
    from public.gift_events e
    cross join bounds b
    where e.created_at >= ((b.today - b.days_back)::timestamp at time zone 'America/Jamaica')
      and e.created_at < (b.today::timestamp at time zone 'America/Jamaica')
    group by (e.created_at at time zone 'America/Jamaica')::date, e.recipient_id
  ),
  ranked as (
    select
      s.*,
      row_number() over (
        partition by s.ranking_date
        order by s.gift_coins desc, s.gift_count desc, s.first_gift_at asc, s.creator_id asc
      ) as ranking_position
    from scores s
  )
  select
    r.ranking_date,
    r.creator_id,
    coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
    coalesce(p.username, 'creator') as username,
    p.avatar_url,
    r.gift_coins,
    r.gift_count,
    r.ranking_position
  from ranked r
  join public.profiles p on p.id = r.creator_id
  where r.ranking_position <= greatest(1, least(coalesce(p_limit, 10), 100))
  order by r.ranking_date desc, r.ranking_position;
$$;

revoke all on function public.get_tikora_daily_creator_ranking_history(integer, integer) from public;
grant execute on function public.get_tikora_daily_creator_ranking_history(integer, integer) to anon, authenticated;

create or replace function public.get_tikora_weekly_league_rankings(
  p_limit integer default 100
)
returns table (
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  league_points bigint,
  cycle_start date,
  ranking_position bigint
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  with current_cycle as (
    -- Match the week key written by the existing send_gift function.
    select date_trunc('week', now())::date as cycle_start
  ),
  ranked as (
    select
      s.user_id as creator_id,
      s.points as league_points,
      s.cycle_start,
      row_number() over (
        order by s.points desc, s.updated_at asc, s.user_id asc
      ) as ranking_position
    from public.league_scores s
    cross join current_cycle c
    where s.cycle_start = c.cycle_start
  )
  select
    r.creator_id,
    coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
    coalesce(p.username, 'creator') as username,
    p.avatar_url,
    r.league_points,
    r.cycle_start,
    r.ranking_position
  from ranked r
  join public.profiles p on p.id = r.creator_id
  where r.ranking_position <= greatest(1, least(coalesce(p_limit, 100), 100))
  order by r.ranking_position;
$$;

revoke all on function public.get_tikora_weekly_league_rankings(integer) from public;
grant execute on function public.get_tikora_weekly_league_rankings(integer) to anon, authenticated;

create or replace function public.get_tikora_popular_live(
  p_limit integer default 20
)
returns table (
  room_id uuid,
  host_id uuid,
  room_title text,
  room_mode text,
  started_at timestamptz,
  host_name text,
  host_username text,
  host_avatar_url text,
  viewer_count bigint,
  gift_coins bigint
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    r.id as room_id,
    r.host_id,
    r.title as room_title,
    r.mode as room_mode,
    r.started_at,
    coalesce(p.display_name, p.username, 'Tikora creator') as host_name,
    coalesce(p.username, 'creator') as host_username,
    p.avatar_url as host_avatar_url,
    coalesce(viewers.viewer_count, 0)::bigint as viewer_count,
    coalesce(gifts.gift_coins, 0)::bigint as gift_coins
  from public.live_rooms r
  join public.profiles p on p.id = r.host_id
  left join lateral (
    select count(distinct a.user_id)::bigint as viewer_count
    from public.live_room_viewer_activity a
    where a.room_id = r.id
      and a.last_heartbeat_at >= now() - interval '90 seconds'
      and a.user_id <> r.host_id
      and not exists (
        select 1
        from public.live_participants participant
        where participant.room_id = r.id and participant.user_id = a.user_id
      )
      and not exists (
        select 1
        from public.live_guest_participants guest
        where guest.room_id = r.id and guest.user_id = a.user_id
      )
  ) viewers on true
  left join lateral (
    select sum(e.coins_spent)::bigint as gift_coins
    from public.gift_events e
    where e.room_id = r.id
  ) gifts on true
  where r.status = 'live'
    and r.audience = 'public'
  order by coalesce(viewers.viewer_count, 0) desc,
    coalesce(gifts.gift_coins, 0) desc,
    r.started_at asc nulls last
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke all on function public.get_tikora_popular_live(integer) from public;
grant execute on function public.get_tikora_popular_live(integer) to anon, authenticated;

comment on function public.get_tikora_daily_creator_rankings(integer) is
  'Daily Tikora creator ranking by gift coin value received since 00:00 America/Jamaica; resets daily at Jamaica midnight.';
comment on function public.get_tikora_daily_creator_ranking_history(integer, integer) is
  'Historical daily creator standings reconstructed from immutable gift_events by Jamaica calendar day for the previous 1-30 completed days.';
comment on function public.get_tikora_weekly_league_rankings(integer) is
  'Weekly creator League standings using the existing league_scores cycle and send_gift scoring rule.';
comment on function public.get_tikora_popular_live(integer) is
  'Lists only public LIVE rooms and orders them by recent viewer heartbeats, then gift coins received.';
