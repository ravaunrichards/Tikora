-- Phase 15: prevent private profiles from appearing in division leaderboards.
-- Preserve the existing public leaderboard contract while applying the same
-- active-account and private-profile rules as the general weekly leaderboard.
begin;

create or replace function public.get_tikora_weekly_league_rankings_by_division(
  p_division text default 'D5',
  p_limit integer default 100
)
returns table(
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
set row_security = 'off'
as $function$
begin
  if p_division not in (
    'D5','D4','D3','D2','D1',
    'C5','C4','C3','C2','C1',
    'B5','B4','B3','B2','B1',
    'A3','A2','A1'
  ) then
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
        order by
          coalesce(s.points, 0) desc,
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
$function$;

comment on function public.get_tikora_weekly_league_rankings_by_division(text, integer)
  is 'Public division leaderboard. Excludes inactive accounts and private profiles before ranking; bounded to 100 results.';

do $verification$
declare
  v_definition text;
  v_rls_disabled_count integer;
begin
  select pg_get_functiondef(
    'public.get_tikora_weekly_league_rankings_by_division(text,integer)'::regprocedure
  ) into v_definition;

  if position('profile_private' in v_definition) = 0
     or position('is_tikora_account_active' in v_definition) = 0 then
    raise exception 'Phase 15 privacy regression: division leaderboard is missing active-account or private-profile filtering';
  end if;

  select count(*) into v_rls_disabled_count
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and not c.relrowsecurity;

  if v_rls_disabled_count > 0 then
    raise exception 'Phase 15 security regression: % public tables have RLS disabled', v_rls_disabled_count;
  end if;

  if has_function_privilege(
    'anon',
    'public.is_tikora_account_active(uuid)'::regprocedure,
    'EXECUTE'
  ) then
    raise exception 'Phase 15 security regression: internal account-status helper is executable by anon';
  end if;
end;
$verification$;

commit;
