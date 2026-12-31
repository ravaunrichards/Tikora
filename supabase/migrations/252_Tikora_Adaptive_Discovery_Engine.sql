-- TIKORA Adaptive Discovery Engine: explicit interests, content-vibe preferences,
-- and first-party engagement learning. Mood is never inferred from biometrics,
-- private messages, microphone, camera, or other covert emotional surveillance.
begin;

alter table public.user_recommendation_preferences
  add column if not exists content_vibes text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_recommendation_preferences_content_vibes_check'
      and conrelid = 'public.user_recommendation_preferences'::regclass
  ) then
    alter table public.user_recommendation_preferences
      add constraint user_recommendation_preferences_content_vibes_check
      check (
        cardinality(content_vibes) <= 3
        and content_vibes <@ array['funny','uplifting','calm','learning','energetic','creative']::text[]
      );
  end if;
end;
$;

create or replace function private.tikora_recommendation_text_matches(
  p_content text,
  p_category text
)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case lower(trim(coalesce(p_category, '')))
    when 'food' then coalesce(p_content, '') ~* '(food|cook(ing)?|recipe|restaurant|dining|meal|cuisine|chef|jerk chicken|jamaican food|caribbean food|baking)'
    when 'gaming' then coalesce(p_content, '') ~* '(gameplay|gaming|video game|gamer|esports|console|pc game|mobile game|xbox|playstation)'
    when 'music' then coalesce(p_content, '') ~* '(music|song|singer|dj|producer|concert|instrument|dancehall|reggae|dance music)'
    when 'comedy' then coalesce(p_content, '') ~* '(comedy|funny|humou?r|joke|skit|parody|stand.?up|meme)'
    when 'fashion' then coalesce(p_content, '') ~* '(fashion|outfit|style|clothing|streetwear|designer|wardrobe)'
    when 'beauty' then coalesce(p_content, '') ~* '(beauty|makeup|skincare|haircare|cosmetic|nails)'
    when 'travel' then coalesce(p_content, '') ~* '(travel|destination|hotel|vacation|tourism|flight|adventure|explore)'
    when 'technology' then coalesce(p_content, '') ~* '(technology|tech|gadget|software|hardware|artificial intelligence|robotics|coding|programming)'
    when 'sports' then coalesce(p_content, '') ~* '(sport|football|soccer|basketball|cricket|tennis|athlete|match|tournament)'
    when 'fitness' then coalesce(p_content, '') ~* '(fitness|workout|exercise|gym|training|wellness|running|yoga)'
    when 'education' then coalesce(p_content, '') ~* '(education|learn(ing)?|tutorial|lesson|course|science|history|study|how.to)'
    when 'business' then coalesce(p_content, '') ~* '(business|entrepreneur|startup|marketing|leadership|career|small business)'
    when 'lifestyle' then coalesce(p_content, '') ~* '(lifestyle|daily routine|home|interior|family|personal growth|productivity)'
    when 'animals' then coalesce(p_content, '') ~* '(animal|pet|dog|cat|wildlife|bird|horse|veterinary)'
    when 'nature' then coalesce(p_content, '') ~* '(nature|wildlife|forest|ocean|beach|mountain|garden|environment)'
    when 'cars' then coalesce(p_content, '') ~* '(car|automotive|motorcycle|vehicle|racing|motorsport|engine)'
    when 'art' then coalesce(p_content, '') ~* '(art|drawing|painting|design|illustration|photography|craft)'
    when 'news' then coalesce(p_content, '') ~* '(news|current events|headline|reporting|journalism|politics|world affairs)'
    when 'funny' then coalesce(p_content, '') ~* '(comedy|funny|humou?r|joke|skit|parody|meme|prank)'
    when 'uplifting' then coalesce(p_content, '') ~* '(inspirational|inspiration|encouragement|uplifting|achievement|kindness|hope|positive story)'
    when 'calm' then coalesce(p_content, '') ~* '(relax(ing)?|calm|peaceful|meditation|nature sounds|ambient|slow living|mindfulness)'
    when 'learning' then coalesce(p_content, '') ~* '(tutorial|how.to|lesson|learn(ing)?|explained|education|science|documentary)'
    when 'energetic' then coalesce(p_content, '') ~* '(high.energy|dance|workout|sports|concert|performance|challenge|adventure)'
    when 'creative' then coalesce(p_content, '') ~* '(creative|art|design|diy|making|craft|photography|music production|writing)'
    else coalesce(p_content, '') ilike '%' || lower(trim(coalesce(p_category, ''))) || '%'
  end;
$$;

revoke all on function private.tikora_recommendation_text_matches(text, text) from public, anon, authenticated;

create or replace function public.set_tikora_adaptive_feed_preferences(
  p_interest_topics text[] default null,
  p_content_vibes text[] default null,
  p_region_code text default null,
  p_regional_rankings_opt_in boolean default null,
  p_personalized_content boolean default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_region text := nullif(upper(trim(coalesce(p_region_code, ''))), '');
  v_topics text[];
  v_vibes text[];
begin
  if v_user is null then
    raise exception 'Sign in to update recommendation preferences';
  end if;
  if p_interest_topics is not null and cardinality(p_interest_topics) > 30 then
    raise exception 'Choose no more than 30 interests';
  end if;
  if p_content_vibes is not null and cardinality(p_content_vibes) > 3 then
    raise exception 'Choose no more than three content vibes';
  end if;
  if p_content_vibes is not null and exists (
    select 1 from unnest(p_content_vibes) requested_vibe
    where lower(trim(requested_vibe)) <> all(array['funny','uplifting','calm','learning','energetic','creative']::text[])
  ) then
    raise exception 'Choose only supported content vibes';
  end if;
  if v_region is not null and v_region !~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$' then
    raise exception 'Use an ISO region code such as JM or JM-01';
  end if;

  select coalesce(array_agg(distinct lower(trim(t))), array[]::text[])
    into v_topics
  from unnest(coalesce(p_interest_topics, array[]::text[])) t
  where trim(t) <> '';

  select coalesce(array_agg(distinct lower(trim(v))), array[]::text[])
    into v_vibes
  from unnest(coalesce(p_content_vibes, array[]::text[])) v
  where trim(v) <> ''
    and lower(trim(v)) = any(array['funny','uplifting','calm','learning','energetic','creative']::text[]);

  insert into public.user_recommendation_preferences(
    user_id, interest_topics, content_vibes, region_code, regional_rankings_opt_in
  )
  values (
    v_user, coalesce(v_topics, array[]::text[]), coalesce(v_vibes, array[]::text[]),
    v_region, coalesce(p_regional_rankings_opt_in, false)
  )
  on conflict (user_id) do update set
    interest_topics = case when p_interest_topics is null
      then public.user_recommendation_preferences.interest_topics else excluded.interest_topics end,
    content_vibes = case when p_content_vibes is null
      then public.user_recommendation_preferences.content_vibes else excluded.content_vibes end,
    region_code = case when p_region_code is null
      then public.user_recommendation_preferences.region_code else excluded.region_code end,
    regional_rankings_opt_in = coalesce(
      p_regional_rankings_opt_in,
      public.user_recommendation_preferences.regional_rankings_opt_in
    ),
    updated_at = now();

  if p_personalized_content is not null then
    insert into public.account_preferences(user_id, personalized_content)
    values (v_user, p_personalized_content)
    on conflict (user_id) do update
      set personalized_content = excluded.personalized_content, updated_at = now();
  end if;

  return jsonb_build_object('saved', true);
end;
$$;

revoke all on function public.set_tikora_adaptive_feed_preferences(text[], text[], text, boolean, boolean)
  from public, anon;
grant execute on function public.set_tikora_adaptive_feed_preferences(text[], text[], text, boolean, boolean)
  to authenticated;

create or replace function public.get_tikora_discovery_feed(
  p_feed text default 'for_you',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table(
  post_id uuid,
  author_id uuid,
  username text,
  display_name text,
  avatar_url text,
  body text,
  topic text,
  hashtags text[],
  content_format text,
  media_type text,
  media_path text,
  published_at timestamptz,
  likes_count bigint,
  comments_count bigint,
  reposts_count bigint,
  views_count bigint,
  rank_score numeric
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
with viewer as (
  select
    auth.uid() user_id,
    coalesce(
      (select ap.personalized_content
       from public.account_preferences ap
       where ap.user_id = auth.uid()),
      true
    ) personalized
),
prefs as (
  select coalesce(rp.interest_topics, array[]::text[]) topics,
         coalesce(rp.content_vibes, array[]::text[]) content_vibes
  from public.user_recommendation_preferences rp
  where rp.user_id = auth.uid()
),
viewer_signal_tokens as (
  select lower(trim(signal.token)) token, sum(signal.weight)::numeric signal_weight
  from (
    select p.topic token, case when v.completed then 3.0 else 1.0 end weight
    from public.post_view_events v join public.posts p on p.id = v.post_id
    where v.user_id = auth.uid() and v.last_viewed_at >= now() - interval '30 days'
      and (v.watch_ms >= 8000 or v.completed)
    union all
    select p.topic, 4.0 from public.post_likes l join public.posts p on p.id = l.post_id
    where l.user_id = auth.uid() and l.created_at >= now() - interval '90 days'
    union all
    select p.topic, 5.0 from public.post_bookmarks b join public.posts p on p.id = b.post_id
    where b.user_id = auth.uid() and b.created_at >= now() - interval '90 days'
    union all
    select p.topic, 4.0 from public.post_reposts r join public.posts p on p.id = r.post_id
    where r.user_id = auth.uid() and r.created_at >= now() - interval '90 days'
    union all
    select p.topic, 3.0 from public.comments c join public.posts p on p.id = c.post_id
    where c.author_id = auth.uid() and c.created_at >= now() - interval '90 days'
  ) signal
  where nullif(trim(coalesce(signal.token, '')), '') is not null
  group by lower(trim(signal.token))
),
candidates as (
  select
    p.id,
    p.author_id,
    p.body,
    p.topic,
    p.hashtags,
    p.content_format,
    p.media_type,
    p.media_path,
    coalesce(p.published_at, p.created_at) published_at,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    coalesce(l.like_count, 0)::bigint likes_count,
    coalesce(c.comment_count, 0)::bigint comments_count,
    coalesce(r.repost_count, 0)::bigint reposts_count,
    coalesce(v.view_count, 0)::bigint views_count,
    coalesce(v.watch_seconds, 0)::bigint watch_seconds,
    coalesce(l.unique_likers, 0)::bigint unique_likers,
    coalesce(c.unique_commenters, 0)::bigint unique_commenters,
    coalesce(r.unique_reposters, 0)::bigint unique_reposters,
    exists(
      select 1 from public.follows f
      where f.follower_id = auth.uid() and f.followed_id = p.author_id
    ) follows_author,
    exists(
      select 1
      from public.follows f1
      join public.follows f2
        on f2.follower_id = f1.followed_id
       and f2.followed_id = f1.follower_id
      where f1.follower_id = auth.uid()
        and f1.followed_id = p.author_id
    ) mutual_friend,
    exists(
      select 1 from public.post_likes pl
      where pl.post_id = p.id and pl.user_id = auth.uid()
    ) viewer_liked,
    exists(
      select 1 from public.post_view_events pe
      where pe.post_id = p.id and pe.user_id = auth.uid()
    ) viewer_watched,
    private.is_tikora_suspicious_post_engagement(p.id) suspicious_engagement
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  left join lateral (
    select
      count(*)::bigint like_count,
      count(distinct user_id)::bigint unique_likers
    from public.post_likes
    where post_id = p.id
  ) l on true
  left join lateral (
    select
      count(*)::bigint comment_count,
      count(distinct author_id)::bigint unique_commenters
    from public.comments
    where post_id = p.id
  ) c on true
  left join lateral (
    select
      count(*)::bigint repost_count,
      count(distinct user_id)::bigint unique_reposters
    from public.post_reposts
    where post_id = p.id
  ) r on true
  left join lateral (
    select
      count(distinct user_id)::bigint view_count,
      coalesce(sum(watch_ms), 0)::bigint / 1000 watch_seconds
    from public.post_view_events
    where post_id = p.id
  ) v on true
  cross join viewer
  where auth.uid() is not null
    and p.status = 'published'
    and coalesce(p.published_at, p.created_at) <= now()
    and p.author_id <> auth.uid()
    and public.is_tikora_account_active(p.author_id)
    and not public.is_tikora_user_blocked(p.author_id)
    and (
      not coalesce(
        (select ap.profile_private
         from public.account_preferences ap
         where ap.user_id = p.author_id),
        false
      )
      or exists(
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.followed_id = p.author_id
      )
    )
    and (
      p.visibility = 'public'
      or (
        p.visibility = 'followers'
        and exists(
          select 1 from public.follows f
          where f.follower_id = auth.uid() and f.followed_id = p.author_id
        )
      )
    )
    and (
      p_feed not in ('following', 'friends')
      or (
        p_feed = 'following'
        and exists(
          select 1 from public.follows f
          where f.follower_id = auth.uid() and f.followed_id = p.author_id
        )
      )
      or (
        p_feed = 'friends'
        and exists(
          select 1
          from public.follows f1
          join public.follows f2
            on f2.follower_id = f1.followed_id
           and f2.followed_id = f1.follower_id
          where f1.follower_id = auth.uid()
            and f1.followed_id = p.author_id
        )
      )
    )
    and not exists(
      select 1
      from public.post_recommendation_feedback fb
      where fb.user_id = auth.uid()
        and (
          fb.post_id = p.id
          or (
            fb.feedback_type = 'hide_creator'
            and exists(
              select 1 from public.posts hidden
              where hidden.id = fb.post_id
                and hidden.author_id = p.author_id
            )
          )
        )
    )
    and (
      p_feed not in ('explore', 'trending')
      or coalesce(p.published_at, p.created_at) >= now() - interval '30 days'
    )
    and p_feed in ('for_you', 'following', 'friends', 'explore', 'trending')
),
scored as (
  select
    candidates.*,
    (
      ln(
        1
        + unique_likers * 2
        + unique_commenters * 3
        + unique_reposters * 4
        + views_count * 0.25
        + watch_seconds * 0.02
      )
      * exp(
        -greatest(
          0,
          extract(epoch from (now() - published_at)) / 86400.0
        ) / 5.0
      )
      -- Viewer-specific affinity and fatigue signals are ignored when the user opts out.
      * case
          when (select personalized from viewer) and follows_author then 1.35
          else 1.0
        end
      * case
          when (select personalized from viewer) and mutual_friend then 1.15
          else 1.0
        end
      * case
          when (select personalized from viewer) and viewer_liked then 0.65
          else 1.0
        end
      * case
          when (select personalized from viewer) and viewer_watched then 0.85
          else 1.0
        end
      * case
          when unique_commenters = 0 then 0.9
          when comments_count > unique_commenters * 5 then 0.75
          else 1.0
        end
      * case
          when (select personalized from viewer)
            and exists (
              select 1 from unnest(coalesce((select topics from prefs), array[]::text[])) selected_topic
              where private.tikora_recommendation_text_matches(
                coalesce(topic, '') || ' ' || coalesce(body, '') || ' ' ||
                coalesce(array_to_string(hashtags, ' '), ''), selected_topic
              )
            )
          then 1.45 else 1.0
        end
      * case
          when (select personalized from viewer)
            and exists (
              select 1 from unnest(coalesce((select content_vibes from prefs), array[]::text[])) selected_vibe
              where private.tikora_recommendation_text_matches(
                coalesce(topic, '') || ' ' || coalesce(body, '') || ' ' ||
                coalesce(array_to_string(hashtags, ' '), ''), selected_vibe
              )
            )
          then 1.20 else 1.0
        end
      * case
          when (select personalized from viewer) then
            1.0 + least(0.8, coalesce((
              select sum(vs.signal_weight) * 0.035 from viewer_signal_tokens vs
              where vs.token = lower(trim(coalesce(topic, '')))
                or exists (
                  select 1 from unnest(coalesce(hashtags, array[]::text[])) tag
                  where lower(trim(both '#' from tag)) = vs.token
                )
            ), 0))
          else 1.0
        end
      -- Content-integrity controls are not disabled by the personalization preference.
      * case when suspicious_engagement then 0.10 else 1.0 end
    )::numeric computed_score
  from candidates
)
, ranked as (
  select scored.*,
    row_number() over (partition by author_id order by computed_score desc, published_at desc, id) creator_position
  from scored
)
select
  id, author_id, username, display_name, avatar_url, body, topic, hashtags,
  content_format, media_type, media_path, published_at, likes_count, comments_count,
  reposts_count, views_count, computed_score
from ranked
order by
  case when p_feed in ('following', 'friends') then published_at end desc,
  case when p_feed in ('for_you', 'explore', 'trending')
    then computed_score * case when creator_position = 1 then 1.0 else 0.72 end
  end desc,
  published_at desc,
  id
limit greatest(1, least(coalesce(p_limit, 20), 50))
offset greatest(0, least(coalesce(p_offset, 0), 5000));
$$;;

comment on column public.user_recommendation_preferences.content_vibes is
'Explicit user-selected content styles they want to discover; never an inferred emotional or mental-health state.';
comment on function public.get_tikora_discovery_feed(text, integer, integer) is
'Ranks eligible published posts using explicit interests, explicit content-vibe preferences and the viewer own recent engagement signals; respects personalization opt-out, privacy, blocks, feedback, freshness and creator diversity.';

commit;
