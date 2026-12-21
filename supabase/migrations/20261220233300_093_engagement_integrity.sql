-- Phase 6 integrity layer: conservatively down-rank coordinated, low-trust engagement bursts.
-- This is a ranking-quality signal, not an automatic account penalty or moderation verdict.

create or replace function private.is_tikora_suspicious_post_engagement(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
with post as (
  select id, coalesce(published_at, created_at) published_at
  from public.posts
  where id = p_post_id
),
actions as (
  select l.user_id actor_id, l.created_at
  from public.post_likes l join post p on p.id = l.post_id
  union all
  select c.author_id, c.created_at
  from public.comments c join post p on p.id = c.post_id
  union all
  select r.user_id, r.created_at
  from public.post_reposts r join post p on p.id = r.post_id
),
actors as (
  select a.actor_id, min(a.created_at) first_action, count(*) action_count, pr.created_at account_created_at
  from actions a
  join public.profiles pr on pr.id = a.actor_id
  group by a.actor_id, pr.created_at
),
stats as (
  select
    count(*)::bigint actor_count,
    count(*) filter (where account_created_at > first_action - interval '1 day')::bigint new_actor_count,
    count(*) filter (where first_action <= p.published_at + interval '10 minutes')::bigint early_actor_count,
    coalesce(sum(action_count), 0)::bigint total_actions
  from actors cross join post p
)
select coalesce(
  actor_count >= 12
  and new_actor_count::numeric / nullif(actor_count, 0) >= 0.75
  and early_actor_count::numeric / nullif(actor_count, 0) >= 0.90
  and total_actions::numeric / nullif(actor_count, 0) >= 2.0,
  false
)
from stats;
$$;
revoke all on function private.is_tikora_suspicious_post_engagement(uuid) from public, anon, authenticated;
comment on function private.is_tikora_suspicious_post_engagement(uuid) is
'Internal conservative signal for unusually concentrated engagement from recently created accounts; used to down-rank content, never to ban accounts.';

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
 exists(select 1 from public.post_view_events pe where pe.post_id=p.id and pe.user_id=auth.uid()) viewer_watched,
 private.is_tikora_suspicious_post_engagement(p.id) suspicious_engagement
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
scored as(
 select candidates.*,
 (ln(1+unique_likers*2+unique_commenters*3+unique_reposters*4+views_count*0.25+watch_seconds*0.02)
 *exp(-greatest(0,extract(epoch from(now()-published_at))/86400.0)/5.0)
 *case when follows_author then 1.35 else 1.0 end
 *case when mutual_friend then 1.15 else 1.0 end
 *case when viewer_liked then 0.65 else 1.0 end
 *case when viewer_watched then 0.85 else 1.0 end
 *case when unique_commenters=0 then 0.9 when comments_count>unique_commenters*5 then 0.75 else 1.0 end
 *case when (select personalized from viewer) and lower(topic)=any(coalesce((select topics from prefs),array[]::text[])) then 1.25 else 1.0 end
 *case when suspicious_engagement then 0.10 else 1.0 end)::numeric computed_score
 from candidates
)
select id,author_id,username,display_name,avatar_url,body,topic,hashtags,content_format,media_type,media_path,published_at,likes_count,comments_count,reposts_count,views_count,computed_score from scored
order by case when p_feed in('following','friends') then published_at end desc,case when p_feed in('for_you','explore','trending') then computed_score end desc,published_at desc,id
limit greatest(1,least(coalesce(p_limit,20),50)) offset greatest(0,least(coalesce(p_offset,0),5000));
$$;

create or replace function public.get_tikora_trending_hashtags(p_days integer default 7,p_limit integer default 20)
returns table(hashtag text,post_count bigint,engagement_count bigint)
language sql stable security definer set search_path='' set row_security=off as $$
with stats as(
 select lower(regexp_replace(trim(both '#' from tag),'[^a-zA-Z0-9_]','','g')) hashtag,count(distinct p.id)::bigint post_count,
 (count(distinct pl.user_id)+count(distinct cm.author_id)*2+count(distinct rp.user_id)*3)::bigint engagement_count
 from public.posts p cross join lateral unnest(p.hashtags) tag
 left join public.post_likes pl on pl.post_id=p.id left join public.comments cm on cm.post_id=p.id left join public.post_reposts rp on rp.post_id=p.id
 where p.status='published' and p.visibility='public' and coalesce(p.published_at,p.created_at)>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,7),90)))
 and public.is_tikora_account_active(p.author_id) and not public.is_tikora_user_blocked(p.author_id)
 and not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id=p.author_id),false)
 and not private.is_tikora_suspicious_post_engagement(p.id)
 group by 1
)
select hashtag,post_count,engagement_count from stats where hashtag<>'' order by engagement_count desc,post_count desc,hashtag limit greatest(1,least(coalesce(p_limit,20),50));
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
 and not private.is_tikora_suspicious_post_engagement(p.id)
 and (p_region_code is null or exists(select 1 from public.user_recommendation_preferences rp where rp.user_id=p.author_id and rp.regional_rankings_opt_in and rp.region_code=upper(trim(p_region_code))))
 group by p.author_id
), ranked as(select scores.*,row_number() over(order by score desc,author_id) pos from scores)
select p.id,p.username,p.display_name,p.avatar_url,r.score,r.pos,b.starts_at from ranked r join public.profiles p on p.id=r.author_id cross join bounds b
where r.pos<=greatest(1,least(coalesce(p_limit,50),100)) order by r.pos;
$$;

revoke all on function public.get_tikora_discovery_feed(text,integer,integer) from public,anon;
revoke all on function public.get_tikora_trending_hashtags(integer,integer) from public,anon;
revoke all on function public.get_tikora_creator_rankings(text,text,integer) from public,anon;
grant execute on function public.get_tikora_discovery_feed(text,integer,integer) to authenticated;
grant execute on function public.get_tikora_trending_hashtags(integer,integer) to authenticated;
grant execute on function public.get_tikora_creator_rankings(text,text,integer) to authenticated;
