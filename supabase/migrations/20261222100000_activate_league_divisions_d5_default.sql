-- Activate Tikora League divisions with D5 as the universal starting division.
-- Existing weekly league_scores and send_gift scoring remain unchanged.
begin;

create table if not exists public.league_memberships (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  division text not null default 'D5'
    check (division in ('D5','D4','D3','D2','D1','C5','C4','C3','C2','C1','B5','B4','B3','B2','B1','A3','A2','A1')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.league_memberships enable row level security;
revoke all on public.league_memberships from public, anon, authenticated;
grant select on public.league_memberships to authenticated;

drop policy if exists "users read their own League membership" on public.league_memberships;
create policy "users read their own League membership"
  on public.league_memberships for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.ensure_tikora_league_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.league_memberships(user_id, division)
  values (new.id, 'D5')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.ensure_tikora_league_membership() from public, anon, authenticated;
drop trigger if exists on_tikora_profile_assign_default_league on public.profiles;
create trigger on_tikora_profile_assign_default_league
  after insert on public.profiles
  for each row execute function public.ensure_tikora_league_membership();

-- Backfill every existing account without changing an established division.
insert into public.league_memberships(user_id, division)
select p.id, 'D5'
from public.profiles p
on conflict (user_id) do nothing;

create index if not exists league_memberships_division_user_idx
  on public.league_memberships(division, user_id);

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
          coalesce(s.updated_at, m.user_id::text::timestamptz) nulls last,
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

revoke all on function public.get_tikora_weekly_league_rankings_by_division(text, integer) from public;
grant execute on function public.get_tikora_weekly_league_rankings_by_division(text, integer) to anon, authenticated;

create or replace function public.get_tikora_my_league_division()
returns text
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select coalesce(
    (select m.division from public.league_memberships m where m.user_id = auth.uid()),
    'D5'
  )
  where auth.uid() is not null;
$$;

revoke all on function public.get_tikora_my_league_division() from public, anon;
grant execute on function public.get_tikora_my_league_division() to authenticated;

comment on table public.league_memberships is
  'Current Tikora League division for each account. All existing and new accounts default to D5; progression is controlled by trusted server-side administration.';
comment on function public.get_tikora_weekly_league_rankings_by_division(text, integer) is
  'Returns the current weekly League leaderboard for one division, including members with zero points.';
commit;
