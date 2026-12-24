-- Platform moderation: banned accounts are excluded from public Tikora surfaces.
-- Existing restrictive account-lifecycle policies consume is_tikora_account_active(),
-- so the new status is enforced consistently without client-side hiding.

begin;

alter table public.account_lifecycle
  add column if not exists banned_at timestamptz,
  add column if not exists pre_ban_status text,
  add column if not exists moderation_reason text;

alter table public.account_lifecycle
  drop constraint if exists account_lifecycle_status_check,
  drop constraint if exists account_lifecycle_check,
  drop constraint if exists account_lifecycle_pre_ban_status_check;

alter table public.account_lifecycle
  add constraint account_lifecycle_status_check
    check (status in ('active', 'deactivated', 'banned')),
  add constraint account_lifecycle_pre_ban_status_check
    check (pre_ban_status is null or pre_ban_status in ('active', 'deactivated')),
  add constraint account_lifecycle_state_check
    check (
      (status = 'active' and deactivated_at is null and banned_at is null)
      or (status = 'deactivated' and deactivated_at is not null and banned_at is null)
      or (status = 'banned' and banned_at is not null)
    ),
  add constraint account_lifecycle_moderation_reason_check
    check (moderation_reason is null or char_length(moderation_reason) <= 500);

create or replace function public.is_tikora_account_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select coalesce((
    select lifecycle.status = 'active'
    from public.account_lifecycle lifecycle
    where lifecycle.user_id = p_user_id
  ), true);
$$;

revoke all on function public.is_tikora_account_active(uuid) from public;
grant execute on function public.is_tikora_account_active(uuid) to anon, authenticated;

-- Only the server/service role can apply or lift a platform ban.
-- A previous deactivation state is preserved and restored when the ban is lifted.
create or replace function public.set_tikora_account_moderation_status(
  p_user_id uuid,
  p_status text,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Platform moderation requires the service role';
  end if;
  if p_user_id is null then raise exception 'A target account is required'; end if;
  if p_status is null or p_status not in ('active', 'banned') then
    raise exception 'Moderation status must be active or banned';
  end if;
  if p_status = 'banned' and v_reason is null then
    raise exception 'A reason is required when banning an account';
  end if;
  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception 'Moderation reason must be 500 characters or fewer';
  end if;

  if p_status = 'banned' then
    insert into public.account_lifecycle (
      user_id, status, deactivated_at, banned_at, pre_ban_status, moderation_reason, updated_at
    )
    values (p_user_id, 'banned', null, now(), 'active', v_reason, now())
    on conflict (user_id) do update
      set pre_ban_status = case
            when public.account_lifecycle.status = 'banned'
              then public.account_lifecycle.pre_ban_status
            else public.account_lifecycle.status
          end,
          status = 'banned',
          banned_at = coalesce(public.account_lifecycle.banned_at, now()),
          moderation_reason = excluded.moderation_reason,
          updated_at = now();
    return true;
  end if;

  update public.account_lifecycle
  set status = coalesce(pre_ban_status, 'active'),
      deactivated_at = case when coalesce(pre_ban_status, 'active') = 'deactivated'
        then deactivated_at else null end,
      banned_at = null,
      pre_ban_status = null,
      moderation_reason = null,
      updated_at = now()
  where user_id = p_user_id and status = 'banned';

  return found;
end;
$$;

revoke all on function public.set_tikora_account_moderation_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_tikora_account_moderation_status(uuid, text, text) to service_role;

-- A banned user cannot reverse the platform decision through self-service lifecycle RPCs.
create or replace function public.deactivate_tikora_account()
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if exists (
    select 1 from public.account_lifecycle
    where user_id = v_user_id and status = 'banned'
  ) then raise exception 'This account is restricted by Tikora'; end if;

  insert into public.account_lifecycle(user_id, status, deactivated_at, updated_at)
  values (v_user_id, 'deactivated', now(), now())
  on conflict (user_id) do update
    set status = 'deactivated', deactivated_at = now(), updated_at = now();
  return true;
end;
$$;

revoke all on function public.deactivate_tikora_account() from public, anon;
grant execute on function public.deactivate_tikora_account() to authenticated;

create or replace function public.reactivate_tikora_account()
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if exists (
    select 1 from public.account_lifecycle
    where user_id = v_user_id and status = 'banned'
  ) then raise exception 'This account is restricted by Tikora'; end if;

  insert into public.account_lifecycle(user_id, status, deactivated_at, updated_at)
  values (v_user_id, 'active', null, now())
  on conflict (user_id) do update
    set status = 'active', deactivated_at = null, updated_at = now();
  return true;
end;
$$;

revoke all on function public.reactivate_tikora_account() from public, anon;
grant execute on function public.reactivate_tikora_account() to authenticated;

-- Security-definer ranking functions bypass RLS, so explicitly exclude banned accounts.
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
    select e.recipient_id as creator_id,
      sum(e.coins_spent)::bigint as gift_coins,
      sum(e.quantity)::bigint as gift_count,
      min(e.created_at) as first_gift_at
    from public.gift_events e
    cross join bounds b
    where e.created_at >= (b.today::timestamp at time zone 'America/Jamaica')
      and e.created_at < ((b.today + 1)::timestamp at time zone 'America/Jamaica')
      and public.is_tikora_account_active(e.recipient_id)
    group by e.recipient_id
  ),
  ranked as (
    select s.*,
      row_number() over (
        order by s.gift_coins desc, s.gift_count desc, s.first_gift_at asc, s.creator_id asc
      ) as ranking_position
    from scores s
  )
  select r.creator_id,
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
    and public.is_tikora_account_active(r.creator_id)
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
    select (now() at time zone 'America/Jamaica')::date as today,
      greatest(1, least(coalesce(p_days, 7), 30)) as days_back
  ),
  scores as (
    select (e.created_at at time zone 'America/Jamaica')::date as ranking_date,
      e.recipient_id as creator_id,
      sum(e.coins_spent)::bigint as gift_coins,
      sum(e.quantity)::bigint as gift_count,
      min(e.created_at) as first_gift_at
    from public.gift_events e
    cross join bounds b
    where e.created_at >= ((b.today - b.days_back)::timestamp at time zone 'America/Jamaica')
      and e.created_at < (b.today::timestamp at time zone 'America/Jamaica')
      and public.is_tikora_account_active(e.recipient_id)
    group by (e.created_at at time zone 'America/Jamaica')::date, e.recipient_id
  ),
  ranked as (
    select s.*,
      row_number() over (
        partition by s.ranking_date
        order by s.gift_coins desc, s.gift_count desc, s.first_gift_at asc, s.creator_id asc
      ) as ranking_position
    from scores s
  )
  select r.ranking_date,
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
    and public.is_tikora_account_active(r.creator_id)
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
    select s.user_id as creator_id,
      s.points as league_points,
      s.cycle_start,
      row_number() over (
        order by s.points desc, s.updated_at asc, s.user_id asc
      ) as ranking_position
    from public.league_scores s
    cross join current_cycle c
    where s.cycle_start = c.cycle_start
      and public.is_tikora_account_active(s.user_id)
  )
  select r.creator_id,
    coalesce(p.display_name, p.username, 'Tikora creator') as display_name,
    coalesce(p.username, 'creator') as username,
    p.avatar_url,
    r.league_points,
    r.cycle_start,
    r.ranking_position
  from ranked r
  join public.profiles p on p.id = r.creator_id
  where r.ranking_position <= greatest(1, least(coalesce(p_limit, 100), 100))
    and public.is_tikora_account_active(r.creator_id)
  order by r.ranking_position;
$$;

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
  select r.id as room_id,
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
        select 1 from public.live_participants participant
        where participant.room_id = r.id and participant.user_id = a.user_id
      )
      and not exists (
        select 1 from public.live_guest_participants guest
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
    and public.is_tikora_account_active(r.host_id)
  order by coalesce(viewers.viewer_count, 0) desc,
    coalesce(gifts.gift_coins, 0) desc,
    r.started_at asc nulls last
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

comment on function public.set_tikora_account_moderation_status(uuid, text, text) is
  'Service-role-only platform moderation. Banned accounts are excluded by restrictive account lifecycle policies and public ranking RPCs.';

commit;
