-- Restrict anonymous execution of trigger-only SECURITY DEFINER functions.
-- Authenticated callers and the service role retain the privileges needed by the
-- existing LIVE triggers; public clients cannot invoke the trigger functions as RPCs.
REVOKE EXECUTE ON FUNCTION public.capture_tikora_live_concurrency_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.capture_tikora_live_concurrency_snapshot() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.end_tikora_live_broadcast_schedule() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.end_tikora_live_broadcast_schedule() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.enforce_tikora_live_chat_controls() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enforce_tikora_live_chat_controls() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.notify_tikora_live_schedule_started() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_tikora_live_schedule_started() TO authenticated, service_role;

-- This helper exposes whether an arbitrary user ID belongs to the admin set.
-- It remains available to signed-in clients for compatibility, but not anon.
REVOKE EXECUTE ON FUNCTION public.is_tikora_profile_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_tikora_profile_admin(uuid) TO authenticated, service_role;

-- Do not include private or inactive users in the public division leaderboard.
CREATE OR REPLACE FUNCTION public.get_tikora_weekly_league_rankings_by_division(
  p_division text DEFAULT 'D5'::text,
  p_limit integer DEFAULT 100
)
RETURNS TABLE(
  creator_id uuid,
  display_name text,
  username text,
  avatar_url text,
  league_points bigint,
  cycle_start date,
  ranking_position bigint,
  league_division text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
SET row_security TO 'off'
AS $function$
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
$function$;
