-- Phase 6: personalised discovery, behavioural signals, feedback and real-data rankings.
begin;

create table if not exists public.user_recommendation_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  interest_topics text[] not null default '{}',
  region_code text,
  regional_rankings_opt_in boolean not null default false,
  updated_at timestamptz not null default now(),
  check (cardinality(interest_topics) <= 30),
  check (region_code is null or region_code ~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$')
);
create table if not exists public.post_view_events (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  view_date date not null default (now() at time zone 'UTC')::date,
  watch_ms integer not null default 0 check (watch_ms between 0 and 3600000),
  completed boolean not null default false,
  view_count integer not null default 1 check (view_count between 1 and 1000),
  first_viewed_at timestamptz not null default now(),
  last_viewed_at timestamptz not null default now(),
  primary key (user_id, post_id, view_date)
);
create table if not exists public.post_recommendation_feedback (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  feedback_type text not null check (feedback_type in ('not_interested','hide_creator')),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists post_view_events_post_date_idx on public.post_view_events(post_id,view_date desc);
create index if not exists post_view_events_user_date_idx on public.post_view_events(user_id,view_date desc);
create index if not exists recommendation_preferences_region_idx on public.user_recommendation_preferences(region_code) where regional_rankings_opt_in;
create index if not exists posts_published_topic_idx on public.posts(topic,published_at desc) where status='published';

alter table public.user_recommendation_preferences enable row level security;
alter table public.post_view_events enable row level security;
alter table public.post_recommendation_feedback enable row level security;
revoke all on public.user_recommendation_preferences,public.post_view_events,public.post_recommendation_feedback from public,anon,authenticated;
grant select,insert,update,delete on public.user_recommendation_preferences to authenticated;
grant select,insert,update on public.post_view_events to authenticated;
grant select,insert,update,delete on public.post_recommendation_feedback to authenticated;
create policy "users manage their recommendation preferences" on public.user_recommendation_preferences for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "users read their own post view history" on public.post_view_events for select to authenticated using(user_id=(select auth.uid()));
create policy "users record their own post views" on public.post_view_events for insert to authenticated with check(user_id=(select auth.uid()));
create policy "users update their own post views" on public.post_view_events for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "users manage their own recommendation feedback" on public.post_recommendation_feedback for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create or replace function public.set_tikora_recommendation_preferences(p_interest_topics text[] default null,p_region_code text default null,p_regional_rankings_opt_in boolean default null,p_personalized_content boolean default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_user uuid:=auth.uid(); v_region text:=nullif(upper(trim(p_region_code)),'');
begin
 if v_user is null then raise exception 'Sign in to update recommendation preferences'; end if;
 if p_interest_topics is not null and cardinality(p_interest_topics)>30 then raise exception 'Choose no more than 30 interests'; end if;
 if v_region is not null and v_region !~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$' then raise exception 'Use an ISO region code such as JM or JM-01'; end if;
 insert into public.user_recommendation_preferences(user_id,interest_topics,region_code,regional_rankings_opt_in)
 values(v_user,coalesce((select array_agg(distinct lower(trim(t))) from unnest(coalesce(p_interest_topics,array[]::text[])) t where trim(t)<>''),array[]::text[]),v_region,coalesce(p_regional_rankings_opt_in,false))
 on conflict(user_id) do update set
 interest_topics=case when p_interest_topics is null then public.user_recommendation_preferences.interest_topics else coalesce((select array_agg(distinct lower(trim(t))) from unnest(p_interest_topics) t where trim(t)<>''),array[]::text[]) end,
 region_code=case when p_region_code is null then public.user_recommendation_preferences.region_code else v_region end,
 regional_rankings_opt_in=coalesce(p_regional_rankings_opt_in,public.user_recommendation_preferences.regional_rankings_opt_in),updated_at=now();
 if p_personalized_content is not null then
  insert into public.account_preferences(user_id,personalized_content) values(v_user,p_personalized_content)
  on conflict(user_id) do update set personalized_content=excluded.personalized_content,updated_at=now();
 end if;
 return jsonb_build_object('saved',true);
end $$;

create or replace function public.reset_tikora_recommendation_preferences()
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'Sign in to reset recommendation preferences'; end if;
 delete from public.user_recommendation_preferences where user_id=v_user;
 delete from public.post_recommendation_feedback where user_id=v_user;
 update public.account_preferences set personalized_content=true,updated_at=now() where user_id=v_user;
 return true;
end $$;

create or replace function public.record_tikora_post_view(p_post_id uuid,p_watch_ms integer default 0,p_completed boolean default false)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_user uuid:=auth.uid(); v_rows integer:=0;
begin
 if v_user is null then return false; end if;
 if p_post_id is null then raise exception 'A post is required'; end if;
 if not exists(select 1 from public.posts p where p.id=p_post_id and p.status='published' and coalesce(p.published_at,p.created_at)<=now()) then return false; end if;
 insert into public.post_view_events(user_id,post_id,view_date,watch_ms,completed)
 values(v_user,p_post_id,(now() at time zone 'UTC')::date,greatest(0,least(coalesce(p_watch_ms,0),3600000)),coalesce(p_completed,false))
 on conflict(user_id,post_id,view_date) do update set
 watch_ms=greatest(public.post_view_events.watch_ms,excluded.watch_ms),
 completed=public.post_view_events.completed or excluded.completed,
 view_count=case when public.post_view_events.last_viewed_at<=now()-interval '30 seconds' then least(1000,public.post_view_events.view_count+1) else public.post_view_events.view_count end,
 last_viewed_at=case when public.post_view_events.last_viewed_at<=now()-interval '30 seconds' then now() else public.post_view_events.last_viewed_at end
 where public.post_view_events.last_viewed_at<=now()-interval '30 seconds'
 or public.post_view_events.watch_ms<excluded.watch_ms or (excluded.completed and not public.post_view_events.completed);
 get diagnostics v_rows=row_count; return v_rows>0;
end $$;

create or replace function public.set_tikora_post_recommendation_feedback(p_post_id uuid,p_feedback_type text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'Sign in to manage recommendations'; end if;
 if p_feedback_type not in('not_interested','hide_creator') then raise exception 'Unsupported recommendation feedback'; end if;
 if not exists(select 1 from public.posts where id=p_post_id and status='published') then raise exception 'This post is not available'; end if;
 insert into public.post_recommendation_feedback(user_id,post_id,feedback_type) values(v_user,p_post_id,p_feedback_type)
 on conflict(user_id,post_id) do update set feedback_type=excluded.feedback_type,created_at=now();
 return true;
end $$;

create or replace function public.get_tikora_discovery_feed(p_feed text default 'for_you',p_limit integer default 20,p_offset integer default 0)
returns table(post_id uuid,author_id uuid,username text,display_name text,avatar_url text,body text,topic text,hashtags text[],content_format text,media_type text,media_path text,published_at timestamptz,likes_count bigint,comments_count bigint,reposts_count bigint,views_count bigint,rank_score numeric)
language sql stable security definer set search_path='' set row_security=off as $$
with viewer as(select auth.uid() user_id,coalesce((select ap.personalized_content from public.account_preferences ap where ap.user_id=auth.uid()),true) personalized),
prefs as(select coalesce(rp.interest_topics,array[]::text[]) topics from public.user_recommendation_preferences rp where rp.user_id=auth.uid()),
candidates as(
 select p.id,p.author_id,p.body,p.topic,p.hashtags,p.content_format,p.media_type,p.media_path,coalesce(p.published_at,p.created_at) published_at,pr.username,pr.display_name,pr.avatar_url,
 coalesce(l.like_count,0)::bigint likes_count,coalesce(c.comment_count,0)::bigint comments_count,coalesce(r.repost_count,0)::bigint reposts_count,coalesce(v.view_count,0)::bigint views_count,coalesce(v.watch_seconds,0)::bigint watch_seconds,
 coalesce(l.unique_likers,0)::bigint unique_likers,coalesce(c.unique_commenters,0)::bigint unique_commenters,coalesce(r.unique_reposters,0)::bigint unique_reposters,
 exists(select 1 from public.follows f where f.follower_id=auth.uid() and f.followed_id=p.author_id) follows_author,
 exists(select 1 from public.follows f1 join public.follows f2 on f2.follower_id=f1.followed_id and f2.followed_id=f1.follower_id where f1.follower_id=auth.uid() and f1.followed_id=p.author_id) mutual_friend,
 exists(select 1 from public.post_likes pl where pl.post_id=p.id and pl.user_id=auth.uid()) viewer_liked,
 exists(select 1 from public.post_view_events pe where pe.post_id=p.id and pe.user_id=auth.uid()) viewer_watched
 from public.posts p join public.profiles pr on pr.id=p.author_id
 left join lateral(select count(*)::bigint like_count,count(distinct user_id)::bigint unique_likers from public.post_likes where post_id=p.id) l on true
 left join lateral(select count(*)::bigint comment_count,count(distinct author_id)::bigint unique_commenters from public.comments where post_id=p.id) c on true
 left join lateral(select count(*)::bigint repost_count,count(distinct user_id)::bigint unique_reposters from public.post_reposts where post_id=p.id) r on true
 left join lateral(select count(distinct user_id)::bigint view_count,coalesce(sum(watch_ms),0)::bigint/1000 watch_seconds from public.post_view_events where post_id=p.id) v on true
 cross join viewer
 where auth.uid() is not null and p.status='published' and coalesce(p.published_at,p.created_at)<=now() and p.author_id<>auth.uid()
 and public.is_tikora_account_active(p.author_id) and not public.is_tikora_user_blocked(p.author_id)
 and (not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.author_id),false) or exists(select 1 from public.follows f where f.follower_id=auth.uid() and f.followed_id=p.author_id))
 and (p.visibility='public' or (p.visibility='followers' and exists(select 1 from public.follows f where f.follower_id=auth.uid() and f.followed_id=p.author_id)))
 and (p_feed not in('following','friends') or (p_feed='following' and exists(select 1 from public.follows f where f.follower_id=auth.uid() and f.followed_id=p.author_id)) or (p_feed='friends' and exists(select 1 from public.follows f1 join public.follows f2 on f2.follower_id=f1.followed_id and f2.followed_id=f1.follower_id where f1.follower_id=auth.uid() and f1.followed_id=p.author_id)))
 and not exists(select 1 from public.post_recommendation_feedback fb where fb.user_id=auth.uid() and (fb.post_id=p.id or (fb.feedback_type='hide_creator' and exists(select 1 from public.posts hidden where hidden.id=fb.post_id and hidden.author_id=p.author_id))))
 and (p_feed not in('explore','trending') or coalesce(p.published_at,p.created_at)>=now()-interval '30 days')
 and p_feed in('for_you','following','friends','explore','trending')
),
scored as(select candidates.*,(ln(1+unique_likers*2+unique_commenters*3+unique_reposters*4+views_count*0.25+watch_seconds*0.02)*exp(-greatest(0,extract(epoch from(now()-published_at))/86400.0)/5.0)*case when follows_author then 1.35 else 1.0 end*case when mutual_friend then 1.15 else 1.0 end*case when viewer_liked then 0.65 else 1.0 end*case when viewer_watched then 0.85 else 1.0 end*case when unique_commenters=0 then 0.9 when comments_count>unique_commenters*5 then 0.75 else 1.0 end*case when (select personalized from viewer) and lower(topic)=any(coalesce((select topics from prefs),array[]::text[])) then 1.25 else 1.0 end)::numeric computed_score from candidates)
select id,author_id,username,display_name,avatar_url,body,topic,hashtags,content_format,media_type,media_path,published_at,likes_count,comments_count,reposts_count,views_count,computed_score from scored
order by case when p_feed in('following','friends') then published_at end desc,case when p_feed in('for_you','explore','trending') then computed_score end desc,published_at desc,id
limit greatest(1,least(coalesce(p_limit,20),50)) offset greatest(0,least(coalesce(p_offset,0),5000));
$$;

create or replace function public.get_tikora_trending_hashtags(p_days integer default 7,p_limit integer default 20)
returns table(hashtag text,post_count bigint,engagement_count bigint) language sql stable security definer set search_path='' set row_security=off as $$
with stats as(
 select lower(regexp_replace(trim(both '#' from tag),'[^a-zA-Z0-9_]','','g')) hashtag,count(distinct p.id)::bigint post_count,
 (count(distinct pl.user_id)+count(distinct cm.author_id)*2+count(distinct rp.user_id)*3)::bigint engagement_count
 from public.posts p cross join lateral unnest(p.hashtags) tag
 left join public.post_likes pl on pl.post_id=p.id left join public.comments cm on cm.post_id=p.id left join public.post_reposts rp on rp.post_id=p.id
 where p.status='published' and p.visibility='public' and coalesce(p.published_at,p.created_at)>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,7),90)))
 and public.is_tikora_account_active(p.author_id) and not public.is_tikora_user_blocked(p.author_id)
 and not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.author_id),false) group by 1
)
select hashtag,post_count,engagement_count from stats where hashtag<>'' order by engagement_count desc,post_count desc,hashtag limit greatest(1,least(coalesce(p_limit,20),50));
$$;

create or replace function public.search_tikora_creators(p_query text,p_limit integer default 20)
returns table(creator_id uuid,username text,display_name text,bio text,avatar_url text,followers_count bigint,is_live boolean)
language sql stable security definer set search_path='' set row_security=off as $$
select p.id,p.username,p.display_name,p.bio,p.avatar_url,
(select count(*)::bigint from public.follows f where f.followed_id=p.id) as followers_count,
exists(select 1 from public.live_rooms r where r.host_id=p.id and r.status='live' and r.audience='public') as is_live
from public.profiles p where auth.uid() is not null and nullif(trim(p_query),'') is not null
and (p.username ilike '%'||trim(p_query)||'%' or p.display_name ilike '%'||trim(p_query)||'%' or p.bio ilike '%'||trim(p_query)||'%')
and public.is_tikora_account_active(p.id) and not public.is_tikora_user_blocked(p.id)
and (not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.id),false) or exists(select 1 from public.follows f where f.follower_id=auth.uid() and f.followed_id=p.id) or p.id=auth.uid())
order by case when lower(p.username)=lower(trim(p_query)) then 0 else 1 end,followers_count desc,p.username limit greatest(1,least(coalesce(p_limit,20),50));
$$;

create or replace function public.search_tikora_posts(p_query text,p_limit integer default 20)
returns table(post_id uuid,author_id uuid,username text,display_name text,avatar_url text,body text,topic text,hashtags text[],content_format text,media_type text,media_path text,published_at timestamptz,likes_count bigint,comments_count bigint,reposts_count bigint,views_count bigint,rank_score numeric)
language sql stable security definer set search_path='' set row_security=off as $$
select f.* from public.get_tikora_discovery_feed('explore',p_limit,0) f
where nullif(trim(p_query),'') is not null and (f.body ilike '%'||trim(p_query)||'%' or f.topic ilike '%'||trim(p_query)||'%' or exists(select 1 from unnest(f.hashtags) h where h ilike '%'||trim(p_query)||'%'))
order by f.rank_score desc,f.published_at desc;
$$;

create or replace function public.get_tikora_creator_rankings(p_period text default 'week',p_region_code text default null,p_limit integer default 50)
returns table(creator_id uuid,username text,display_name text,avatar_url text,ranking_score bigint,ranking_position bigint,period_start timestamptz)
language sql stable security definer set search_path='' set row_security=off as $$
with bounds as(select case p_period when 'day' then now()-interval '1 day' when 'week' then now()-interval '7 days' when 'month' then now()-interval '30 days' when 'year' then now()-interval '365 days' else now()-interval '7 days' end starts_at),
scores as(
 select p.author_id,(count(distinct l.user_id)*2+count(distinct c.author_id)*3+count(distinct r.user_id)*4+count(distinct v.user_id))::bigint score
 from public.posts p cross join bounds b
 left join public.post_likes l on l.post_id=p.id and l.created_at>=b.starts_at
 left join public.comments c on c.post_id=p.id and c.created_at>=b.starts_at
 left join public.post_reposts r on r.post_id=p.id and r.created_at>=b.starts_at
 left join public.post_view_events v on v.post_id=p.id and v.last_viewed_at>=b.starts_at
 where p.status='published' and coalesce(p.published_at,p.created_at)>=b.starts_at and p.visibility='public'
 and public.is_tikora_account_active(p.author_id) and not public.is_tikora_user_blocked(p.author_id)
 and not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.author_id),false)
 and (p_region_code is null or exists(select 1 from public.user_recommendation_preferences rp where rp.user_id=p.author_id and rp.regional_rankings_opt_in and rp.region_code=upper(trim(p_region_code))))
 group by p.author_id
), ranked as(select scores.*,row_number() over(order by score desc,author_id) pos from scores)
select p.id,p.username,p.display_name,p.avatar_url,r.score,r.pos,b.starts_at from ranked r join public.profiles p on p.id=r.author_id cross join bounds b
where r.pos<=greatest(1,least(coalesce(p_limit,50),100)) order by r.pos;
$$;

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

create or replace function public.get_tikora_gifter_rankings(p_period text default 'week',p_limit integer default 50)
returns table(gifter_id uuid,username text,display_name text,avatar_url text,gift_coins bigint,gift_count bigint,ranking_position bigint)
language sql stable security definer set search_path='' set row_security=off as $$
with bounds as(select case p_period when 'day' then now()-interval '1 day' when 'week' then now()-interval '7 days' when 'month' then now()-interval '30 days' when 'year' then now()-interval '365 days' else now()-interval '7 days' end starts_at),
scores as(select e.sender_id,sum(e.coins_spent)::bigint coins,sum(e.quantity)::bigint gifts from public.gift_events e join public.live_rooms r on r.id=e.room_id,bounds b where e.created_at>=b.starts_at and r.audience='public' and public.is_tikora_account_active(e.sender_id) and not public.is_tikora_user_blocked(e.sender_id) group by e.sender_id),
ranked as(select scores.*,row_number() over(order by coins desc,gifts desc,sender_id) pos from scores)
select p.id,p.username,p.display_name,p.avatar_url,r.coins,r.gifts,r.pos from ranked r join public.profiles p on p.id=r.sender_id
where not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.id),false)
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

revoke all on function public.set_tikora_recommendation_preferences(text[],text,boolean,boolean) from public,anon;
revoke all on function public.reset_tikora_recommendation_preferences() from public,anon;
revoke all on function public.record_tikora_post_view(uuid,integer,boolean) from public,anon;
revoke all on function public.set_tikora_post_recommendation_feedback(uuid,text) from public,anon;
revoke all on function public.get_tikora_discovery_feed(text,integer,integer) from public,anon;
revoke all on function public.get_tikora_trending_hashtags(integer,integer) from public,anon;
revoke all on function public.search_tikora_creators(text,integer) from public,anon;
revoke all on function public.search_tikora_posts(text,integer) from public,anon;
revoke all on function public.get_tikora_creator_rankings(text,text,integer) from public,anon;
revoke all on function public.get_tikora_host_rankings(text,integer) from public,anon;
revoke all on function public.get_tikora_gifter_rankings(text,integer) from public,anon;
revoke all on function public.get_tikora_live_discovery(integer) from public,anon;
grant execute on function public.set_tikora_recommendation_preferences(text[],text,boolean,boolean) to authenticated;
grant execute on function public.reset_tikora_recommendation_preferences() to authenticated;
grant execute on function public.record_tikora_post_view(uuid,integer,boolean) to authenticated;
grant execute on function public.set_tikora_post_recommendation_feedback(uuid,text) to authenticated;
grant execute on function public.get_tikora_discovery_feed(text,integer,integer) to authenticated;
grant execute on function public.get_tikora_trending_hashtags(integer,integer) to authenticated;
grant execute on function public.search_tikora_creators(text,integer) to authenticated;
grant execute on function public.search_tikora_posts(text,integer) to authenticated;
grant execute on function public.get_tikora_creator_rankings(text,text,integer) to authenticated;
grant execute on function public.get_tikora_host_rankings(text,integer) to authenticated;
grant execute on function public.get_tikora_gifter_rankings(text,integer) to authenticated;
grant execute on function public.get_tikora_live_discovery(integer) to authenticated;
comment on table public.post_view_events is 'Daily per-user post viewing aggregates with repeat-view throttling.';
comment on table public.post_recommendation_feedback is 'User controls for not-interested posts and hidden creators.';
comment on function public.get_tikora_discovery_feed(text,integer,integer) is 'Server-ranked For You, Following, Friends, Explore and Trending feeds using real engagement signals.';
commit;
