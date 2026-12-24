-- Phase 11: creator-owned, aggregate-only analytics reporting.
-- These functions deliberately expose no viewer identities or demographics.
-- The underlying LIVE viewer activity table remains service-role-only.
-- No wallet, gift, payout, subscription or advertising ledger is modified.

create or replace function public.get_tikora_creator_post_analytics(p_days integer default 30)
returns table (
  report_date date,
  posts_published bigint,
  view_events bigint,
  unique_post_viewers bigint,
  watch_seconds bigint,
  likes bigint,
  comments bigint,
  reposts bigint
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  with bounds as (
    select
      (now() at time zone 'UTC')::date as today,
      greatest(1, least(coalesce(p_days, 30), 90)) as days_back
  ),
  days as (
    select generate_series(
      b.today - (b.days_back - 1),
      b.today,
      interval '1 day'
    )::date as report_date
    from bounds b
  ),
  creator_posts as (
    select p.id, p.published_at
    from public.posts p
    where p.author_id = auth.uid()
      and p.status = 'published'
      and p.published_at is not null
      and p.published_at >= (
        select (today - (days_back - 1))::timestamp at time zone 'UTC' from bounds
      )
      and p.published_at < (
        select (today + 1)::timestamp at time zone 'UTC' from bounds
      )
  ),
  published_daily as (
    select (p.published_at at time zone 'UTC')::date as report_date, count(*)::bigint as total
    from creator_posts p
    group by 1
  ),
  views_daily as (
    select
      v.view_date as report_date,
      coalesce(sum(v.view_count), 0)::bigint as view_events,
      count(distinct v.user_id)::bigint as unique_viewers,
      (coalesce(sum(v.watch_ms), 0)::bigint / 1000) as watch_seconds
    from public.post_view_events v
    join public.posts p on p.id = v.post_id
    where p.author_id = auth.uid()
      and p.status = 'published'
      and v.view_date >= (select today - (days_back - 1) from bounds)
      and v.view_date <= (select today from bounds)
    group by v.view_date
  ),
  likes_daily as (
    select (l.created_at at time zone 'UTC')::date as report_date, count(*)::bigint as total
    from public.post_likes l
    join public.posts p on p.id = l.post_id
    where p.author_id = auth.uid()
      and p.status = 'published'
      and l.created_at >= ((select today - (days_back - 1) from bounds)::timestamp at time zone 'UTC')
      and l.created_at < ((select today + 1 from bounds)::timestamp at time zone 'UTC')
    group by 1
  ),
  comments_daily as (
    select (c.created_at at time zone 'UTC')::date as report_date, count(*)::bigint as total
    from public.comments c
    join public.posts p on p.id = c.post_id
    where p.author_id = auth.uid()
      and p.status = 'published'
      and c.created_at >= ((select today - (days_back - 1) from bounds)::timestamp at time zone 'UTC')
      and c.created_at < ((select today + 1 from bounds)::timestamp at time zone 'UTC')
    group by 1
  ),
  reposts_daily as (
    select (r.created_at at time zone 'UTC')::date as report_date, count(*)::bigint as total
    from public.post_reposts r
    join public.posts p on p.id = r.post_id
    where p.author_id = auth.uid()
      and p.status = 'published'
      and r.created_at >= ((select today - (days_back - 1) from bounds)::timestamp at time zone 'UTC')
      and r.created_at < ((select today + 1 from bounds)::timestamp at time zone 'UTC')
    group by 1
  )
  select
    d.report_date,
    coalesce(pub.total, 0)::bigint,
    coalesce(v.view_events, 0)::bigint,
    coalesce(v.unique_viewers, 0)::bigint,
    coalesce(v.watch_seconds, 0)::bigint,
    coalesce(l.total, 0)::bigint,
    coalesce(c.total, 0)::bigint,
    coalesce(r.total, 0)::bigint
  from days d
  left join published_daily pub using (report_date)
  left join views_daily v using (report_date)
  left join likes_daily l using (report_date)
  left join comments_daily c using (report_date)
  left join reposts_daily r using (report_date)
  where auth.uid() is not null
  order by d.report_date;
$function$;

revoke all on function public.get_tikora_creator_post_analytics(integer) from public, anon;
grant execute on function public.get_tikora_creator_post_analytics(integer) to authenticated;

comment on function public.get_tikora_creator_post_analytics(integer) is
'Returns daily aggregate performance for the authenticated creator own published posts only; no viewer identities are exposed.';

create or replace function public.get_tikora_creator_live_analytics(p_days integer default 30)
returns table (
  report_date date,
  live_sessions bigint,
  viewer_sessions bigint,
  live_watch_seconds bigint
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  with bounds as (
    select
      (now() at time zone 'UTC')::date as today,
      greatest(1, least(coalesce(p_days, 30), 90)) as days_back
  ),
  days as (
    select generate_series(
      b.today - (b.days_back - 1),
      b.today,
      interval '1 day'
    )::date as report_date
    from bounds b
  ),
  rooms_daily as (
    select
      (r.started_at at time zone 'UTC')::date as report_date,
      count(*)::bigint as live_sessions
    from public.live_rooms r
    where r.host_id = auth.uid()
      and r.started_at is not null
      and r.started_at >= ((select today - (days_back - 1) from bounds)::timestamp at time zone 'UTC')
      and r.started_at < ((select today + 1 from bounds)::timestamp at time zone 'UTC')
    group by 1
  ),
  viewers_daily as (
    select
      (r.started_at at time zone 'UTC')::date as report_date,
      count(*)::bigint as viewer_sessions,
      coalesce(sum(a.watch_seconds), 0)::bigint as live_watch_seconds
    from public.live_room_viewer_activity a
    join public.live_rooms r on r.id = a.room_id
    where r.host_id = auth.uid()
      and r.started_at is not null
      and r.started_at >= ((select today - (days_back - 1) from bounds)::timestamp at time zone 'UTC')
      and r.started_at < ((select today + 1 from bounds)::timestamp at time zone 'UTC')
    group by 1
  )
  select
    d.report_date,
    coalesce(r.live_sessions, 0)::bigint,
    coalesce(v.viewer_sessions, 0)::bigint,
    coalesce(v.live_watch_seconds, 0)::bigint
  from days d
  left join rooms_daily r using (report_date)
  left join viewers_daily v using (report_date)
  where auth.uid() is not null
  order by d.report_date;
$function$;

revoke all on function public.get_tikora_creator_live_analytics(integer) from public, anon;
grant execute on function public.get_tikora_creator_live_analytics(integer) to authenticated;

comment on function public.get_tikora_creator_live_analytics(integer) is
'Returns daily aggregate LIVE sessions, viewer-sessions and watch time for the authenticated host own rooms only. Viewer activity remains service-role-only; viewer identities and peak concurrency are not exposed.';
