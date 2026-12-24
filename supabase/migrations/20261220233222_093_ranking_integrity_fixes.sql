-- Phase 6 correction: apply the selected rolling period to host watch-time and gifts.
-- Public LIVE rooms remain discoverable when the host explicitly publishes to public.
create or replace function public.get_tikora_host_rankings(p_period text default 'week',p_limit integer default 50)
returns table(host_id uuid,username text,display_name text,avatar_url text,live_minutes bigint,gift_coins bigint,ranking_position bigint)
language sql stable security definer set search_path='' set row_security=off as $$
with bounds as(select case p_period when 'day' then now()-interval '1 day' when 'week' then now()-interval '7 days' when 'month' then now()-interval '30 days' when 'year' then now()-interval '365 days' else now()-interval '7 days' end starts_at),
rooms as(select r.id,r.host_id from public.live_rooms r,bounds b where r.status in('live','ended') and coalesce(r.started_at,r.created_at)>=b.starts_at and r.audience='public'),
viewer as(select a.room_id,sum(a.watch_seconds)::bigint/60 minutes from public.live_room_viewer_activity a join rooms r on r.id=a.room_id cross join bounds b where a.last_heartbeat_at>=b.starts_at group by a.room_id),
gifts as(select e.room_id,sum(e.coins_spent)::bigint coins from public.gift_events e join rooms r on r.id=e.room_id cross join bounds b where e.created_at>=b.starts_at group by e.room_id),
scores as(select r.host_id,coalesce(sum(v.minutes),0)::bigint live_minutes,coalesce(sum(g.coins),0)::bigint gift_coins from rooms r left join viewer v on v.room_id=r.id left join gifts g on g.room_id=r.id group by r.host_id),
ranked as(select scores.*,row_number() over(order by live_minutes*2+gift_coins desc,host_id) pos from scores)
select p.id,p.username,p.display_name,p.avatar_url,r.live_minutes,r.gift_coins,r.pos from ranked r join public.profiles p on p.id=r.host_id
where public.is_tikora_account_active(p.id) and not public.is_tikora_user_blocked(p.id)
and not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.id),false)
and r.pos<=greatest(1,least(coalesce(p_limit,50),100)) order by r.pos;
$$;

create or replace function public.get_tikora_live_discovery(p_limit integer default 30)
returns table(room_id uuid,host_id uuid,room_title text,room_mode text,started_at timestamptz,host_username text,host_display_name text,avatar_url text,viewer_count bigint,gift_coins bigint)
language sql stable security definer set search_path='' set row_security=off as $$
select r.id,r.host_id,r.title,r.mode,r.started_at,p.username,p.display_name,p.avatar_url,coalesce(v.viewer_count,0)::bigint,coalesce(g.gift_coins,0)::bigint
from public.live_rooms r join public.profiles p on p.id=r.host_id
left join lateral(select count(distinct a.user_id)::bigint viewer_count from public.live_room_viewer_activity a where a.room_id=r.id and a.last_heartbeat_at>=now()-interval '90 seconds') v on true
left join lateral(select sum(e.coins_spent)::bigint gift_coins from public.gift_events e where e.room_id=r.id) g on true
where auth.uid() is not null and r.status='live' and r.audience='public' and public.is_tikora_account_active(r.host_id) and not public.is_tikora_user_blocked(r.host_id)
order by viewer_count desc,gift_coins desc,r.started_at asc limit greatest(1,least(coalesce(p_limit,30),50));
$$;