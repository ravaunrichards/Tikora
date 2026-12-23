-- Keep private and inactive accounts out of the public per-division League leaderboard.
-- Match the privacy contract already applied to the global weekly League leaderboard.
-- CREATE OR REPLACE preserves the existing anon/authenticated RPC grants.
begin;

create or replace function public.get_tikora_weekly_league_rankings_by_division(
  p_division text default 'D5',
  p_limit integer default 100
)
returns table (
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  league_points bigint,
  cycle_start date,
  ranking_position bigint,
  league_division text
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if p_division not in ('D5','D4','D3','D2','D1','C5','C4','C3','C2','C1','B5','B4','B3','B2','B1','A3','A2','A1') then
    raise exception 'Invalid League division';
  end if;

  return query
  with current_cycle as (
    select date_trunc('week', now())::date as cycle_start
  ),
  division_members as (
    select m.user_id, m.division
    from public.league_memberships m
    where m.division = p_division
      and public.is_tikora_account_active(m.user_id)
      and not coalesce((
        select preferences.profile_private
        from public.account_preferences preferences
        where preferences.user_id = m.user_id
      ), false)
  ),
  scores as (
    select s.user_id, s.points, s.updated_at, s.cycle_start
    from public.league_scores s
    cross join current_cycle c
    where s.cycle_start = c.cycle_start
  ),
  ranked as (
    select
      m.user_id,
      m.division,
      coalesce(s.points, 0)::bigint as league_points,
      c.cycle_start,
      row_number() over (
        order by coalesce(s.points, 0) desc,
          coalesce(s.updated_at, 'infinity'::timestamptz),
          m.user_id
      ) as ranking_position
    from division_members m
    cross join current_cycle c
    left join scores s on s.user_id = m.user_id
  )
  select
    r.user_id,
    coalesce(p.display_name, p.username, 'Tikora creator'),
    coalesce(p.username, 'creator'),
    p.avatar_url,
    r.league_points,
    r.cycle_start,
    r.ranking_position,
    r.division
  from ranked r
  join public.profiles p on p.id = r.user_id
  where r.ranking_position <= greatest(1, least(coalesce(p_limit, 100), 100))
  order by r.ranking_position;
end;
$$;

do $$
declare
  v_definition text := pg_get_functiondef(
    'public.get_tikora_weekly_league_rankings_by_division(text,integer)'::regprocedure
  );
begin
  if not has_function_privilege(
      'anon',
      'public.get_tikora_weekly_league_rankings_by_division(text,integer)',
      'EXECUTE'
    )
    or not has_function_privilege(
      'authenticated',
      'public.get_tikora_weekly_league_rankings_by_division(text,integer)',
      'EXECUTE'
    ) then
    raise exception 'The public League division RPC lost its existing API-role EXECUTE grant';
  end if;

  if v_definition not ilike '%is_tikora_account_active%'
     or v_definition not ilike '%profile_private%' then
    raise exception 'League division ranking must exclude inactive and private accounts';
  end if;
end
$$;

comment on function public.get_tikora_weekly_league_rankings_by_division(text, integer) is
  'Returns the current weekly League leaderboard for one division, including eligible zero-point members; private and inactive accounts are omitted.';

commit;
