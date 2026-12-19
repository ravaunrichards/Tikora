-- Respect private-account settings in public discovery RPCs.
-- Private creators are omitted from global rankings; private fan clubs remain
-- visible only to their owner and existing members. Public LIVE rooms remain
-- discoverable when the host explicitly sets the room audience to public.
begin;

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
      and public.is_tikora_account_active(e.recipient_id)
      and not coalesce((
        select preferences.profile_private
        from public.account_preferences preferences
        where preferences.user_id = e.recipient_id
      ), false)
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
      and public.is_tikora_account_active(e.recipient_id)
      and not coalesce((
        select preferences.profile_private
        from public.account_preferences preferences
        where preferences.user_id = e.recipient_id
      ), false)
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
      and public.is_tikora_account_active(s.user_id)
      and not coalesce((
        select preferences.profile_private
        from public.account_preferences preferences
        where preferences.user_id = s.user_id
      ), false)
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

create or replace function public.get_tikora_fan_club_directory()
returns table (
  id uuid,
  creator_id uuid,
  name text,
  description text,
  creator_name text,
  username text,
  avatar_url text,
  member_count bigint,
  is_member boolean,
  enabled boolean
)
language sql
stable
security definer
set search_path = 'public'
set row_security = off
as $$
  select
    c.id,
    c.creator_id,
    c.name,
    c.description,
    p.display_name as creator_name,
    p.username,
    p.avatar_url,
    (select count(*) from public.fan_club_memberships m where m.fan_club_id = c.id) as member_count,
    exists (
      select 1 from public.fan_club_memberships mine
      where mine.fan_club_id = c.id and mine.user_id = auth.uid()
    ) as is_member,
    c.enabled
  from public.fan_clubs c
  join public.profiles p on p.id = c.creator_id
  where (
      c.enabled = true
      or c.creator_id = auth.uid()
      or public.is_tikora_fan_club_member(c.id)
    )
    and (
      not coalesce((
        select preferences.profile_private
        from public.account_preferences preferences
        where preferences.user_id = c.creator_id
      ), false)
      or c.creator_id = auth.uid()
      or public.is_tikora_fan_club_member(c.id)
    )
  order by c.created_at desc;
$$;

-- CREATE OR REPLACE preserves the existing grants. Assert the public discovery
-- RPCs remain callable by the API roles so this privacy fix does not break UI.
do $$
begin
  if not has_function_privilege('anon', 'public.get_tikora_daily_creator_rankings(integer)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.get_tikora_daily_creator_rankings(integer)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.get_tikora_daily_creator_ranking_history(integer,integer)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.get_tikora_daily_creator_ranking_history(integer,integer)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.get_tikora_weekly_league_rankings(integer)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.get_tikora_weekly_league_rankings(integer)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.get_tikora_fan_club_directory()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.get_tikora_fan_club_directory()', 'EXECUTE') then
    raise exception 'A public discovery RPC lost its existing API-role EXECUTE grant';
  end if;

  if pg_get_functiondef('public.get_tikora_daily_creator_rankings(integer)'::regprocedure) not ilike '%profile_private%'
     or pg_get_functiondef('public.get_tikora_daily_creator_ranking_history(integer,integer)'::regprocedure) not ilike '%profile_private%'
     or pg_get_functiondef('public.get_tikora_weekly_league_rankings(integer)'::regprocedure) not ilike '%profile_private%'
     or pg_get_functiondef('public.get_tikora_fan_club_directory()'::regprocedure) not ilike '%profile_private%' then
    raise exception 'Private-account visibility filter is missing from a public discovery RPC';
  end if;
end
$$;

commit;
