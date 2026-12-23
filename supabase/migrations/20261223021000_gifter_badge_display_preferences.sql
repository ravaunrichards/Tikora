-- Public-facing gifter badge surfaces and account-controlled display preferences.
-- Progression, gift history and wallet accounting remain in the existing tables/RPCs.
begin;

create table if not exists public.gifter_badge_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  show_on_profile boolean not null default true,
  show_in_live boolean not null default true,
  show_in_comments boolean not null default true,
  selected_badge_level smallint,
  updated_at timestamptz not null default now(),
  constraint gifter_badge_preferences_selected_level_check
    check (selected_badge_level is null or selected_badge_level between 1 and 50)
);

alter table public.gifter_badge_preferences enable row level security;
revoke all on public.gifter_badge_preferences from public, anon, authenticated;
grant select on public.gifter_badge_preferences to authenticated;

create policy "users can read their own gifter badge preferences"
on public.gifter_badge_preferences for select to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.get_tikora_gifter_badge_preferences()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_preferences public.gifter_badge_preferences%rowtype;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select * into v_preferences
  from public.gifter_badge_preferences
  where user_id = v_user_id;

  return jsonb_build_object(
    'show_on_profile', coalesce(v_preferences.show_on_profile, true),
    'show_in_live', coalesce(v_preferences.show_in_live, true),
    'show_in_comments', coalesce(v_preferences.show_in_comments, true),
    'selected_badge_level', case
      when v_preferences.selected_badge_level is not null and exists (
        select 1 from public.user_gifter_level_badges earned
        where earned.user_id = v_user_id and earned.level = v_preferences.selected_badge_level
      ) then v_preferences.selected_badge_level
      else null
    end
  );
end;
$$;

create or replace function public.set_tikora_gifter_badge_preferences(
  p_show_on_profile boolean,
  p_show_in_live boolean,
  p_show_in_comments boolean,
  p_selected_badge_level smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_show_on_profile is null or p_show_in_live is null or p_show_in_comments is null then
    raise exception 'Choose visibility for each gifter badge surface';
  end if;

  if p_selected_badge_level is not null and not exists (
    select 1 from public.user_gifter_level_badges badge
    where badge.user_id = v_user_id
      and badge.level = p_selected_badge_level
  ) then
    if exists (
      select 1 from public.gifter_badge_preferences current_preferences
      where current_preferences.user_id = v_user_id
        and current_preferences.selected_badge_level = p_selected_badge_level
    ) then
      -- A revoked primary badge is stale preference state, not a reason to block visibility changes.
      p_selected_badge_level := null;
    else
      raise exception 'You can only display a gifter badge level you have earned';
    end if;
  end if;

  insert into public.gifter_badge_preferences(
    user_id, show_on_profile, show_in_live, show_in_comments, selected_badge_level, updated_at
  )
  values (
    v_user_id, p_show_on_profile, p_show_in_live, p_show_in_comments, p_selected_badge_level, now()
  )
  on conflict (user_id) do update
  set show_on_profile = excluded.show_on_profile,
      show_in_live = excluded.show_in_live,
      show_in_comments = excluded.show_in_comments,
      selected_badge_level = excluded.selected_badge_level,
      updated_at = now();

  return public.get_tikora_gifter_badge_preferences();
end;
$$;

create or replace function public.get_tikora_public_gifter_badges(
  p_user_ids uuid[],
  p_surface text
)
returns table (user_id uuid, level smallint)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if p_surface not in ('profile', 'live', 'comments') then
    raise exception 'Unsupported gifter badge display surface';
  end if;

  return query
  select badge.user_id, badge.level
  from public.user_gifter_level_badges badge
  left join public.gifter_badge_preferences preferences
    on preferences.user_id = badge.user_id
  where badge.user_id = any(coalesce(p_user_ids, array[]::uuid[]))
    and badge.level = case
      when preferences.selected_badge_level is not null
        and exists (
          select 1 from public.user_gifter_level_badges selected
          where selected.user_id = badge.user_id
            and selected.level = preferences.selected_badge_level
        )
      then preferences.selected_badge_level
      else (
        select max(earned.level)
        from public.user_gifter_level_badges earned
        where earned.user_id = badge.user_id
      )
    end
    and case p_surface
      when 'profile' then coalesce(preferences.show_on_profile, true)
      when 'live' then coalesce(preferences.show_in_live, true)
      when 'comments' then coalesce(preferences.show_in_comments, true)
      else false
    end;
end;
$$;

revoke all on function public.get_tikora_gifter_badge_preferences() from public, anon;
grant execute on function public.get_tikora_gifter_badge_preferences() to authenticated;

revoke all on function public.set_tikora_gifter_badge_preferences(boolean, boolean, boolean, smallint) from public, anon;
grant execute on function public.set_tikora_gifter_badge_preferences(boolean, boolean, boolean, smallint) to authenticated;

revoke all on function public.get_tikora_public_gifter_badges(uuid[], text) from public;
grant execute on function public.get_tikora_public_gifter_badges(uuid[], text) to anon, authenticated;

commit;
