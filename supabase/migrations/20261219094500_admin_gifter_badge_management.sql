-- Secure administrator controls for the existing 1–50 Gifter Level Up Program.
-- These operations affect progression/badge state only; gift events, wallet balances,
-- wallet transactions, creator earnings and payment records remain untouched.
begin;

create table if not exists public.gifter_badge_admin_overrides (
  user_id uuid not null references public.profiles(id) on delete cascade,
  level smallint not null references public.gifter_level_catalog(level) on delete cascade,
  revoked_at timestamptz not null default now(),
  revoked_by uuid references auth.users(id) on delete set null,
  reason text,
  primary key (user_id, level)
);

alter table public.gifter_badge_admin_overrides enable row level security;
revoke all on public.gifter_badge_admin_overrides from public, anon, authenticated;
grant all on public.gifter_badge_admin_overrides to service_role;

-- Keep manually revoked badges from being silently re-awarded by the normal
-- progression trigger when the user sends another gift.
create or replace function public.sync_tikora_gifter_level_badges()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  insert into public.user_gifter_level_badges(user_id, level)
  select new.user_id, catalog.level
  from public.gifter_level_catalog catalog
  where catalog.xp_required <= new.xp
    and not exists (
      select 1 from public.gifter_badge_admin_overrides revoked
      where revoked.user_id = new.user_id and revoked.level = catalog.level
    )
  on conflict (user_id, level) do nothing;
  return new;
end;
$$;

create or replace function public.admin_list_gifter_accounts(p_search text default null)
returns table (
  user_id uuid,
  email text,
  display_name text,
  username text,
  created_at timestamptz,
  xp bigint,
  current_level smallint,
  enrolled boolean,
  badge_levels smallint[]
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.username,
    u.created_at,
    coalesce(progress.xp, 0)::bigint,
    coalesce((
      select max(b.level)::smallint
      from public.user_gifter_level_badges b
      where b.user_id = u.id
    ), 0)::smallint,
    coalesce(membership.enrolled, true),
    coalesce((
      select array_agg(b.level order by b.level)
      from public.user_gifter_level_badges b
      where b.user_id = u.id
    ), array[]::smallint[])
  from auth.users u
  join public.profiles p on p.id = u.id
  left join public.gifter_progress progress on progress.user_id = u.id
  left join public.gifter_program_memberships membership on membership.user_id = u.id
  where p_search is null
     or trim(p_search) = ''
     or coalesce(u.email, '') ilike '%' || trim(p_search) || '%'
     or coalesce(p.display_name, '') ilike '%' || trim(p_search) || '%'
     or coalesce(p.username, '') ilike '%' || trim(p_search) || '%'
  order by
    coalesce((select max(b.level) from public.user_gifter_level_badges b where b.user_id = u.id), 0) desc,
    u.created_at desc
  limit 100;
end;
$$;

revoke all on function public.admin_list_gifter_accounts(text) from public, anon;
grant execute on function public.admin_list_gifter_accounts(text) to authenticated;

create or replace function public.admin_manage_gifter_badges(
  p_user_id uuid,
  p_action text,
  p_level smallint default null,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_target_xp bigint;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  perform public.require_tikora_admin();

  if p_user_id is null then raise exception 'Choose a Tikora account'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Tikora account not found';
  end if;
  if p_action is null or p_action not in ('set_level', 'reset_progress', 'remove_badge', 'remove_all_badges') then
    raise exception 'Invalid gifter badge action';
  end if;
  if v_reason is null then raise exception 'An audit reason is required'; end if;
  if char_length(v_reason) > 500 then raise exception 'Reason must be 500 characters or fewer'; end if;

  if p_action = 'set_level' then
    if p_level is null or p_level < 0 or p_level > 50 then
      raise exception 'Choose a gifter level between 0 and 50';
    end if;
    if p_level = 0 then
      delete from public.gifter_badge_admin_overrides where user_id = p_user_id;
      delete from public.user_gifter_level_badges where user_id = p_user_id;
      insert into public.gifter_progress(user_id, xp, updated_at)
      values (p_user_id, 0, now())
      on conflict (user_id) do update set xp = 0, updated_at = now();
    else
      select xp_required into v_target_xp
      from public.gifter_level_catalog where level = p_level;
      if v_target_xp is null then raise exception 'Gifter level is not configured'; end if;
      delete from public.gifter_badge_admin_overrides
      where user_id = p_user_id and level <= p_level;
      delete from public.user_gifter_level_badges
      where user_id = p_user_id and level > p_level;
      insert into public.gifter_progress(user_id, xp, updated_at)
      values (p_user_id, v_target_xp, now())
      on conflict (user_id) do update set xp = excluded.xp, updated_at = now();
      -- Explicitly grant the selected badge set even when the user has opted out
      -- of automatic progression (the existing membership trigger still protects XP).
      insert into public.user_gifter_level_badges(user_id, level)
      select p_user_id, catalog.level
      from public.gifter_level_catalog catalog
      where catalog.level <= p_level
      on conflict (user_id, level) do nothing;
    end if;
  elsif p_action = 'reset_progress' then
    delete from public.gifter_badge_admin_overrides where user_id = p_user_id;
    delete from public.user_gifter_level_badges where user_id = p_user_id;
    insert into public.gifter_progress(user_id, xp, updated_at)
    values (p_user_id, 0, now())
    on conflict (user_id) do update set xp = 0, updated_at = now();
  elsif p_action = 'remove_badge' then
    if p_level is null or p_level < 1 or p_level > 50 then
      raise exception 'Choose a badge level between 1 and 50';
    end if;
    delete from public.user_gifter_level_badges
    where user_id = p_user_id and level = p_level;
    insert into public.gifter_badge_admin_overrides(user_id, level, revoked_by, reason)
    values (p_user_id, p_level, auth.uid(), v_reason)
    on conflict (user_id, level) do update
      set revoked_at = now(), revoked_by = auth.uid(), reason = excluded.reason;
  else
    delete from public.user_gifter_level_badges where user_id = p_user_id;
    insert into public.gifter_badge_admin_overrides(user_id, level, revoked_by, reason)
    select p_user_id, catalog.level, auth.uid(), v_reason
    from public.gifter_level_catalog catalog
    on conflict (user_id, level) do update
      set revoked_at = now(), revoked_by = auth.uid(), reason = excluded.reason;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
  values (
    auth.uid(),
    'gifter_badge_' || p_action,
    p_user_id,
    jsonb_build_object('level', p_level, 'reason', v_reason)
  );
  return true;
end;
$$;

revoke all on function public.admin_manage_gifter_badges(uuid, text, smallint, text) from public, anon;
grant execute on function public.admin_manage_gifter_badges(uuid, text, smallint, text) to authenticated;

commit;
