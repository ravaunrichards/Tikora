-- TIKORA migration 238: Independent Profile Views system
-- Profile-only activity. Does not track posts, stories, video, LIVE or follower analytics.
begin;

create table if not exists public.profile_view_system_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default true,
  premium_enabled boolean not null default true,
  free_retention_days integer not null default 7 check (free_retention_days between 1 and 7),
  premium_retention_days integer not null default 90 check (premium_retention_days between 30 and 365),
  updated_at timestamptz not null default now()
);
insert into public.profile_view_system_settings(id) values (1) on conflict (id) do nothing;

create table if not exists public.profile_view_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default true,
  appear_in_viewer_lists boolean not null default true,
  notifications_enabled boolean not null default true,
  show_repeat_visits boolean not null default true,
  show_visit_time boolean not null default true,
  history_enabled boolean not null default true,
  retention_days integer not null default 7 check (retention_days in (1,7,30,90)),
  updated_at timestamptz not null default now()
);

-- Entitlements are written only by trusted subscription/backend services.
-- No client-side user can grant themselves Premium access.
create table if not exists public.profile_view_premium_access (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  entitlement_source text not null,
  valid_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.profile_view_events (
  id uuid primary key default gen_random_uuid(),
  event_key uuid not null unique,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint profile_view_not_self check (viewer_id <> profile_id)
);
create index if not exists profile_view_events_owner_recent_idx
  on public.profile_view_events(profile_id, viewed_at desc);
create index if not exists profile_view_events_expiry_idx
  on public.profile_view_events(expires_at);
create index if not exists profile_view_events_visitor_idx
  on public.profile_view_events(profile_id, viewer_id, viewed_at desc);

create table if not exists public.profile_view_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.profile_view_events(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique(user_id, event_id)
);
create index if not exists profile_view_notifications_owner_recent_idx
  on public.profile_view_notifications(user_id, created_at desc);

alter table public.profile_view_system_settings enable row level security;
alter table public.profile_view_settings enable row level security;
alter table public.profile_view_premium_access enable row level security;
alter table public.profile_view_events enable row level security;
alter table public.profile_view_notifications enable row level security;

revoke all on public.profile_view_system_settings, public.profile_view_premium_access,
  public.profile_view_events, public.profile_view_notifications from public, anon, authenticated;
revoke all on public.profile_view_settings from public, anon;
grant select, insert, update on public.profile_view_settings to authenticated;
grant select, update on public.profile_view_notifications to authenticated;
grant select on public.profile_view_events to authenticated;
grant all on public.profile_view_system_settings, public.profile_view_premium_access,
  public.profile_view_events, public.profile_view_notifications to service_role;
grant all on public.profile_view_settings to service_role;

drop policy if exists profile_view_settings_owner_all on public.profile_view_settings;
create policy profile_view_settings_owner_all on public.profile_view_settings
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists profile_view_events_mutual_owner_read on public.profile_view_events;
create policy profile_view_events_mutual_owner_read on public.profile_view_events
  for select to authenticated
  using (
    profile_id = (select auth.uid())
    and expires_at > now()
    and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
      from public.profile_view_settings s where s.user_id = viewer_id), true)
    and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
      from public.profile_view_settings s where s.user_id = (select auth.uid())), true)
  );

drop policy if exists profile_view_notifications_owner_read on public.profile_view_notifications;
create policy profile_view_notifications_owner_read on public.profile_view_notifications
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists profile_view_notifications_owner_update on public.profile_view_notifications;
create policy profile_view_notifications_owner_update on public.profile_view_notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.get_tikora_profile_view_access()
returns table(system_enabled boolean, premium_enabled boolean, is_premium boolean,
  free_retention_days integer, premium_retention_days integer)
language sql stable security definer set search_path = '' set row_security = off
as $$
  select coalesce(c.enabled, false), coalesce(c.premium_enabled, false),
    coalesce(c.premium_enabled and e.user_id is not null
      and (e.valid_until is null or e.valid_until > now()), false),
    coalesce(c.free_retention_days, 7), coalesce(c.premium_retention_days, 90)
  from (select (select auth.uid()) as uid) u
  left join public.profile_view_system_settings c on c.id = 1
  left join public.profile_view_premium_access e on e.user_id = u.uid;
$$;

create or replace function public.save_tikora_profile_view_settings(
  p_enabled boolean, p_appear_in_viewer_lists boolean, p_notifications_enabled boolean,
  p_show_repeat_visits boolean, p_show_visit_time boolean, p_history_enabled boolean,
  p_retention_days integer
) returns boolean
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_uid uuid := auth.uid(); v_premium boolean; v_free_max integer; v_premium_max integer;
begin
  if v_uid is null then raise exception 'Sign in to manage Profile Views settings' using errcode = '42501'; end if;
  select coalesce(c.premium_enabled and e.user_id is not null
    and (e.valid_until is null or e.valid_until > now()), false),
    coalesce(c.free_retention_days, 7), coalesce(c.premium_retention_days, 90)
  into v_premium, v_free_max, v_premium_max
  from public.profile_view_system_settings c
  left join public.profile_view_premium_access e on e.user_id = v_uid
  where c.id = 1;
  if not found then raise exception 'Profile Views is not configured'; end if;
  if p_retention_days not in (1,7,30,90) then raise exception 'Choose a supported retention period'; end if;
  if p_retention_days > (case when v_premium then v_premium_max else v_free_max end) then
    raise exception 'This retention period requires a higher TIKORA Profile Views entitlement';
  end if;
  insert into public.profile_view_settings(user_id, enabled, appear_in_viewer_lists,
    notifications_enabled, show_repeat_visits, show_visit_time, history_enabled,
    retention_days, updated_at)
  values (v_uid, p_enabled, p_appear_in_viewer_lists, p_notifications_enabled,
    p_show_repeat_visits, p_show_visit_time, p_history_enabled,
    p_retention_days, now())
  on conflict (user_id) do update set enabled = excluded.enabled,
    appear_in_viewer_lists = excluded.appear_in_viewer_lists,
    notifications_enabled = excluded.notifications_enabled,
    show_repeat_visits = excluded.show_repeat_visits,
    show_visit_time = excluded.show_visit_time,
    history_enabled = excluded.history_enabled,
    retention_days = excluded.retention_days, updated_at = now();
  return true;
end;
$$;

create or replace function public.record_tikora_profile_view(p_profile_id uuid, p_event_key uuid)
returns boolean
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare
  v_viewer uuid := auth.uid();
  v_owner_settings public.profile_view_settings%rowtype;
  v_viewer_settings public.profile_view_settings%rowtype;
  v_config public.profile_view_system_settings%rowtype;
  v_owner_premium boolean;
  v_days integer;
  v_event_id uuid;
begin
  if v_viewer is null then raise exception 'Sign in to record a profile view' using errcode = '42501'; end if;
  if p_profile_id is null or p_event_key is null or p_profile_id = v_viewer then return false; end if;
  select * into v_config from public.profile_view_system_settings where id = 1;
  if not found or not v_config.enabled then return false; end if;
  if not exists (select 1 from public.profiles p where p.id = p_profile_id) then return false; end if;
  if public.is_tikora_user_blocked(p_profile_id) then return false; end if;
  select * into v_owner_settings from public.profile_view_settings where user_id = p_profile_id;
  select * into v_viewer_settings from public.profile_view_settings where user_id = v_viewer;
  if (found and not v_viewer_settings.enabled) then return false; end if;
  if v_owner_settings.user_id is null then
    v_owner_settings.enabled := true; v_owner_settings.appear_in_viewer_lists := true;
    v_owner_settings.history_enabled := true; v_owner_settings.notifications_enabled := true;
    v_owner_settings.retention_days := v_config.free_retention_days;
  end if;
  if not coalesce(v_owner_settings.enabled, true)
    or not coalesce(v_owner_settings.appear_in_viewer_lists, true)
    or not coalesce(v_owner_settings.history_enabled, true)
    or not coalesce(v_viewer_settings.enabled, true)
    or not coalesce(v_viewer_settings.appear_in_viewer_lists, true) then return false; end if;
  select exists (select 1 from public.profile_view_premium_access e
    where e.user_id = p_profile_id and (e.valid_until is null or e.valid_until > now()))
    into v_owner_premium;
  v_days := case when v_owner_premium and v_config.premium_enabled
    then least(coalesce(v_owner_settings.retention_days, v_config.premium_retention_days), v_config.premium_retention_days)
    else least(coalesce(v_owner_settings.retention_days, v_config.free_retention_days), v_config.free_retention_days) end;
  -- Bound repeat-trigger spam while still recording meaningful return visits.
  if exists (select 1 from public.profile_view_events e
    where e.viewer_id = v_viewer and e.profile_id = p_profile_id
      and e.viewed_at > now() - interval '60 seconds' and e.expires_at > now()) then
    return false;
  end if;
  insert into public.profile_view_events(event_key, viewer_id, profile_id, expires_at)
  values (p_event_key, v_viewer, p_profile_id, now() + make_interval(days => v_days))
  on conflict (event_key) do nothing
  returning id into v_event_id;
  if v_event_id is null then return false; end if;
  if coalesce(v_owner_settings.notifications_enabled, true) then
    insert into public.profile_view_notifications(user_id, event_id)
    values (p_profile_id, v_event_id) on conflict do nothing;
  end if;
  return true;
end;
$$;

create or replace function public.get_tikora_profile_viewers()
returns table(event_id uuid, visitor_id uuid, username text, display_name text,
  avatar_url text, viewed_at timestamptz, expires_at timestamptz, repeat_visits bigint,
  notification_id uuid, notification_read_at timestamptz)
language sql stable security definer set search_path = '' set row_security = off
as $$
  select e.id, e.viewer_id, p.username, p.display_name, p.avatar_url,
    e.viewed_at, e.expires_at,
    (select count(*) from public.profile_view_events r
      where r.profile_id = e.profile_id and r.viewer_id = e.viewer_id and r.expires_at > now()),
    n.id, n.read_at
  from public.profile_view_events e
  join public.profiles p on p.id = e.viewer_id
  left join public.profile_view_notifications n on n.event_id = e.id and n.user_id = e.profile_id
  where e.profile_id = (select auth.uid()) and e.expires_at > now()
    and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
      from public.profile_view_settings s where s.user_id = e.viewer_id), true)
    and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
      from public.profile_view_settings s where s.user_id = e.profile_id), true)
    and not public.is_tikora_user_blocked(e.viewer_id)
  order by e.viewed_at desc limit 200;
$$;



create or replace function public.get_tikora_profile_view_summary()
returns table(total_views bigint, unique_visitors bigint, returning_visitors bigint, unread_notifications bigint)
language sql stable security definer set search_path = '' set row_security = off
as $$
  with visible_events as (
    select e.id, e.viewer_id
    from public.profile_view_events e
    where e.profile_id = (select auth.uid()) and e.expires_at > now()
      and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
        from public.profile_view_settings s where s.user_id = e.viewer_id), true)
      and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
        from public.profile_view_settings s where s.user_id = (select auth.uid())), true)
      and not public.is_tikora_user_blocked(e.viewer_id)
  ), frequency as (
    select viewer_id, count(*) as visits from visible_events group by viewer_id
  )
  select count(v.id), count(distinct v.viewer_id),
    count(distinct v.viewer_id) filter (where f.visits > 1),
    count(*) filter (where n.id is not null and n.read_at is null)
  from visible_events v
  left join frequency f on f.viewer_id = v.viewer_id
  left join public.profile_view_notifications n on n.event_id = v.id and n.user_id = (select auth.uid());
$$;

create or replace function public.get_tikora_profile_view_analytics()
returns table(view_date date, views bigint, unique_visitors bigint, returning_visitors bigint)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
declare v_uid uuid := auth.uid(); v_premium boolean;
begin
  if v_uid is null then raise exception 'Sign in to view Profile Views insights' using errcode = '42501'; end if;
  select coalesce(c.premium_enabled and e.user_id is not null
    and (e.valid_until is null or e.valid_until > now()), false)
  into v_premium
  from public.profile_view_system_settings c
  left join public.profile_view_premium_access e on e.user_id = v_uid
  where c.id = 1;
  if not coalesce(v_premium, false) then
    raise exception 'An active TIKORA Premium entitlement is required for Profile Views insights'
      using errcode = '42501';
  end if;
  return query
  with visible_events as (
    select e.viewer_id, e.viewed_at::date as visit_day
    from public.profile_view_events e
    where e.profile_id = v_uid and e.expires_at > now()
      and e.viewed_at >= current_date - 29
      and coalesce((select s.enabled and s.appear_in_viewer_lists
        from public.profile_view_settings s where s.user_id = e.viewer_id), true)
      and coalesce((select s.enabled and s.appear_in_viewer_lists and s.history_enabled
        from public.profile_view_settings s where s.user_id = v_uid), true)
      and not public.is_tikora_user_blocked(e.viewer_id)
  ), visitor_frequency as (
    select viewer_id, count(*) as visit_count
    from visible_events group by viewer_id
  ), calendar_days as (
    select generate_series(current_date - 29, current_date, interval '1 day')::date as day
  )
  select d.day, count(v.visit_day),
    count(distinct v.viewer_id),
    count(distinct v.viewer_id) filter (where f.visit_count > 1)
  from calendar_days d
  left join visible_events v on v.visit_day = d.day
  left join visitor_frequency f on f.viewer_id = v.viewer_id
  group by d.day order by d.day;
end;
$$;

create or replace function public.admin_get_tikora_profile_view_config()
returns table(enabled boolean, premium_enabled boolean, free_retention_days integer,
  premium_retention_days integer, active_events bigint, expiring_events bigint)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query select c.enabled, c.premium_enabled, c.free_retention_days, c.premium_retention_days,
    (select count(*) from public.profile_view_events e where e.expires_at > now()),
    (select count(*) from public.profile_view_events e where e.expires_at <= now())
  from public.profile_view_system_settings c where c.id = 1;
end;
$$;

create or replace function public.admin_update_tikora_profile_view_config(
  p_enabled boolean, p_premium_enabled boolean, p_free_retention_days integer,
  p_premium_retention_days integer
) returns boolean
language plpgsql security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_free_retention_days not between 1 and 7 or p_premium_retention_days not between 30 and 365 then
    raise exception 'Retention limits are outside the supported range' using errcode = '22023';
  end if;
  update public.profile_view_system_settings set enabled = p_enabled,
    premium_enabled = p_premium_enabled, free_retention_days = p_free_retention_days,
    premium_retention_days = p_premium_retention_days, updated_at = now() where id = 1;
  return found;
end;
$$;

create or replace function public.cleanup_expired_tikora_profile_views()
returns bigint
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_deleted bigint;
begin
  delete from public.profile_view_events where expires_at <= now();
  get diagnostics v_deleted = row_count;
  delete from public.profile_view_settings s
    where not exists (select 1 from public.profiles p where p.id = s.user_id);
  return v_deleted;
end;
$$;

revoke all on function public.get_tikora_profile_view_access() from public, anon;
revoke all on function public.save_tikora_profile_view_settings(boolean,boolean,boolean,boolean,boolean,boolean,integer) from public, anon;
revoke all on function public.record_tikora_profile_view(uuid,uuid) from public, anon;
revoke all on function public.get_tikora_profile_viewers() from public, anon;
revoke all on function public.get_tikora_profile_view_summary() from public, anon;
revoke all on function public.get_tikora_profile_view_analytics() from public, anon;
revoke all on function public.admin_get_tikora_profile_view_config() from public, anon, authenticated;
revoke all on function public.admin_update_tikora_profile_view_config(boolean,boolean,integer,integer) from public, anon, authenticated;
revoke all on function public.cleanup_expired_tikora_profile_views() from public, anon, authenticated;
grant execute on function public.get_tikora_profile_view_access() to authenticated;
grant execute on function public.save_tikora_profile_view_settings(boolean,boolean,boolean,boolean,boolean,boolean,integer) to authenticated;
grant execute on function public.record_tikora_profile_view(uuid,uuid) to authenticated;
grant execute on function public.get_tikora_profile_viewers() to authenticated;
grant execute on function public.get_tikora_profile_view_summary() to authenticated;
grant execute on function public.get_tikora_profile_view_analytics() to authenticated;
grant execute on function public.admin_get_tikora_profile_view_config() to authenticated;
grant execute on function public.admin_update_tikora_profile_view_config(boolean,boolean,integer,integer) to authenticated;
grant execute on function public.cleanup_expired_tikora_profile_views() to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
        and tablename = 'profile_view_events') then
    alter publication supabase_realtime add table public.profile_view_events;
  end if;
end;
$$;

-- Reap expired event rows daily where pg_cron is installed; reads also enforce expires_at.
do $$
begin
  if to_regclass('cron.job') is not null then
    execute $job$
      select cron.unschedule(jobid) from cron.job
      where jobname = 'tikora-cleanup-expired-profile-views'
    $job$;
    execute $job$
      select cron.schedule('tikora-cleanup-expired-profile-views', '15 3 * * *',
        'select public.cleanup_expired_tikora_profile_views();')
    $job$;
  end if;
end;
$$;

comment on table public.profile_view_events is
  'Profile visits only. Does not record post, story, video, LIVE or follower views. Events expire by expires_at.';
comment on table public.profile_view_premium_access is
  'Trusted backend-managed Profile Views Premium entitlement bridge. Client roles have no access.';
commit;
