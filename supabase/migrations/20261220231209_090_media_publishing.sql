-- Phase 5: secure publishing, multi-asset posts, drafts, mentions and scheduled release.
-- All media remains in the existing private tikora-media bucket.

alter table public.posts
  add column if not exists licensed_music_track_ids text[] not null default '{}',
  add column if not exists content_format text not null default 'text',
  add column if not exists status text not null default 'published',
  add column if not exists scheduled_at timestamptz,
  add column if not exists published_at timestamptz default now(),
  add column if not exists hashtags text[] not null default '{}',
  add column if not exists mentioned_user_ids uuid[] not null default '{}';

alter table public.posts drop constraint if exists posts_body_check;
alter table public.posts drop constraint if exists posts_body_length_check;
alter table public.posts
  add constraint posts_body_length_check check (char_length(body) <= 2200),
  add constraint posts_content_format_check check (content_format in ('text','photo','carousel','short_video','long_video')),
  add constraint posts_status_check check (status in ('published','scheduled'));

create index if not exists posts_published_feed_idx
  on public.posts(status, published_at desc)
  where status = 'published';
create index if not exists posts_author_status_idx
  on public.posts(author_id, status, created_at desc);
create index if not exists posts_hashtags_gin_idx
  on public.posts using gin(hashtags);

create table if not exists public.post_media_items (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  position smallint not null check (position between 0 and 19),
  created_at timestamptz not null default now(),
  unique(post_id, position)
);
create index if not exists post_media_items_post_position_idx
  on public.post_media_items(post_id, position);

create table if not exists public.post_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 2200),
  content_format text not null check (content_format in ('text','photo','carousel','short_video','long_video')),
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  licensed_music_track_ids text[] not null default '{}',
  hashtags text[] not null default '{}',
  mentioned_user_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists post_drafts_owner_updated_idx
  on public.post_drafts(owner_id, updated_at desc);

alter table public.post_drafts
  add column if not exists soundtrack_path text,
  add column if not exists subtitle_path text;

create table if not exists public.post_draft_media_items (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.post_drafts(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  position smallint not null check (position between 0 and 19),
  created_at timestamptz not null default now(),
  unique(draft_id, position)
);
create index if not exists post_draft_media_draft_position_idx
  on public.post_draft_media_items(draft_id, position);

alter table public.post_media_items enable row level security;
alter table public.post_drafts enable row level security;
alter table public.post_draft_media_items enable row level security;

revoke all on table public.post_media_items from public, anon, authenticated;
revoke all on table public.post_drafts from public, anon, authenticated;
revoke all on table public.post_draft_media_items from public, anon, authenticated;
grant select, insert, delete on table public.post_media_items to authenticated;
grant select, insert, update, delete on table public.post_drafts to authenticated;
grant select, insert, delete on table public.post_draft_media_items to authenticated;
grant usage on schema private to authenticated;

create policy "creators read post media in their post audience"
on public.post_media_items for select to authenticated
using (
  owner_id = (select auth.uid())
  or exists (
    select 1 from public.posts p
    where p.id = post_id
      and p.status = 'published'
      and private.is_tikora_account_active(p.author_id)
      and not is_tikora_user_blocked(p.author_id)
      and (
        p.author_id = (select auth.uid())
        or p.visibility = 'public'
        or (p.visibility = 'followers' and exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
        ))
      )
  )
);
create policy "authors attach media to their own posts"
on public.post_media_items for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and (storage.foldername(storage_path))[2] = (select auth.uid())::text
  and (storage.foldername(storage_path))[1] in ('posts','drafts','post-media')
  and exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid()))
);
create policy "authors remove their own post media"
on public.post_media_items for delete to authenticated
using (owner_id = (select auth.uid()));

create policy "creators manage their own post drafts"
on public.post_drafts for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
create policy "creators manage their own draft media"
on public.post_draft_media_items for all to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and (storage.foldername(storage_path))[1] = 'drafts'
  and (storage.foldername(storage_path))[2] = (select auth.uid())::text
  and exists (select 1 from public.post_drafts d where d.id = draft_id and d.owner_id = (select auth.uid()))
);

-- Subtitle path is part of the post contract used by the insert policy below.
alter table public.posts add column if not exists subtitle_path text;

-- Restrict newly created post references to objects in the authenticated author's own media folders.
drop policy if exists "users can publish their own posts" on public.posts;
drop policy if exists "active accounts can create posts" on public.posts;
create policy "active creators publish their own posts and media"
on public.posts for insert to authenticated
with check (
  author_id = (select auth.uid())
  and private.is_tikora_account_active((select auth.uid()))
  and (
    media_path is null
    or (
      (storage.foldername(media_path))[1] in ('posts','drafts')
      and (storage.foldername(media_path))[2] = (select auth.uid())::text
    )
  )
  and (
    soundtrack_path is null
    or (
      (storage.foldername(soundtrack_path))[1] in ('posts','drafts')
      and (storage.foldername(soundtrack_path))[2] = (select auth.uid())::text
    )
  )
  and (
    subtitle_path is null
    or (
      (storage.foldername(subtitle_path))[1] in ('posts','drafts')
      and (storage.foldername(subtitle_path))[2] = (select auth.uid())::text
    )
  )
);

-- Replace overlapping permissive SELECT policies with one audience-aware rule.
drop policy if exists "active accounts are visible in public post reads" on public.posts;
drop policy if exists "public posts are visible" on public.posts;
create policy "published posts are visible to their audience"
on public.posts for select to authenticated
using (
  private.is_tikora_account_active(author_id)
  and not is_tikora_user_blocked(author_id)
  and (status = 'published' or author_id = (select auth.uid()))
  and (
    author_id = (select auth.uid())
    or (status = 'published' and visibility = 'public')
    or (
      status = 'published'
      and visibility = 'followers'
      and exists (
        select 1 from public.follows f
        where f.follower_id = (select auth.uid()) and f.followed_id = posts.author_id
      )
    )
  )
);

-- Existing story publishing used stories/<user-id>/... but the original upload
-- policy did not include the stories folder. Correct that real upload failure.
drop policy if exists "users upload their own Tikora media" on storage.objects;
create policy "users upload their own Tikora media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and (storage.foldername(name))[1] in ('posts','comments','messages','profiles','stories','drafts')
);

create policy "Tikora story media visible to story audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'stories'
  and exists (
    select 1 from public.creator_stories s
    where s.media_path = storage.objects.name
      and s.expires_at > now()
      and (
        s.creator_id = (select auth.uid())
        or s.audience = 'public'
        or (s.audience = 'followers' and exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid()) and f.followed_id = s.creator_id
        ))
      )
  )
);

create policy "Tikora draft media visible to its owner"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'drafts'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.post_draft_media_items d
    where d.storage_path = storage.objects.name
      and d.owner_id = (select auth.uid())
  )
);

create policy "Tikora primary post media visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and exists (
    select 1 from public.posts p
    where p.media_path = storage.objects.name
      and (storage.foldername(storage.objects.name))[1] in ('posts','drafts')
      and (storage.foldername(storage.objects.name))[2] = p.author_id::text
      and p.status = 'published'
      and private.is_tikora_account_active(p.author_id)
      and not is_tikora_user_blocked(p.author_id)
      and (
        p.author_id = (select auth.uid())
        or p.visibility = 'public'
        or (p.visibility = 'followers' and exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
        ))
      )
  )
);

-- Allow large creator uploads while retaining the private bucket and MIME allowlist.
update storage.buckets
set file_size_limit = 262144000
where id = 'tikora-media';

create or replace function private.notify_tikora_post_mentions()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
set row_security = off
as '
declare
  v_mentioned_user uuid;
  v_author_name text;
begin
  select display_name into v_author_name
  from public.profiles where id = new.author_id;

  foreach v_mentioned_user in array coalesce(new.mentioned_user_ids, array[]::uuid[]) loop
    if v_mentioned_user is not null and v_mentioned_user <> new.author_id then
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        v_mentioned_user,
        ''post_mention'',
        ''You were mentioned'',
        coalesce(v_author_name, ''A creator'') || '' mentioned you in a post.'',
        new.id
      );
    end if;
  end loop;
  return new;
end;
';
revoke all on function private.notify_tikora_post_mentions() from public, anon, authenticated;
drop trigger if exists tikora_notify_post_mentions on public.posts;
create trigger tikora_notify_post_mentions
after insert on public.posts
for each row
when (cardinality(new.mentioned_user_ids) > 0)
execute function private.notify_tikora_post_mentions();

create policy "Tikora published carousel media visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and exists (
    select 1
    from public.post_media_items m
    join public.posts p on p.id = m.post_id
    where m.storage_path = storage.objects.name
      and (storage.foldername(storage.objects.name))[2] = p.author_id::text
      and p.status = 'published'
      and private.is_tikora_account_active(p.author_id)
      and not is_tikora_user_blocked(p.author_id)
      and (
        p.author_id = (select auth.uid())
        or p.visibility = 'public'
        or (p.visibility = 'followers' and exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
        ))
      )
  )
);

-- Replace the legacy media policy so scheduled posts and their comments/audio
-- cannot be fetched by followers before the scheduled release time.
drop policy if exists "Tikora post media visible to post audience" on storage.objects;
create policy "Tikora post media visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (
    (
      (storage.foldername(name))[1] in ('posts','drafts')
      and exists (
        select 1 from public.posts p
        where p.media_path = storage.objects.name
          and (storage.foldername(name))[2] = p.author_id::text
          and (
            p.author_id = (select auth.uid())
            or (
              p.status = 'published'
              and (
                p.visibility = 'public'
                or (p.visibility = 'followers' and exists (
                  select 1 from public.follows f
                  where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
                ))
              )
            )
          )
      )
    )
    or (
      (storage.foldername(name))[1] = 'comments'
      and exists (
        select 1
        from public.comments c
        join public.posts p on p.id = c.post_id
        where c.media_path = storage.objects.name
          and p.status = 'published'
          and (
            p.author_id = (select auth.uid())
            or p.visibility = 'public'
            or (p.visibility = 'followers' and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
            ))
          )
      )
    )
    or (
      (storage.foldername(name))[1] = 'messages'
      and exists (
        select 1 from public.dm_messages m
        where m.media_path = storage.objects.name
          and (m.sender_id = (select auth.uid()) or m.recipient_id = (select auth.uid()))
      )
    )
    or (
      (storage.foldername(name))[1] = 'profiles'
      and (storage.foldername(name))[2] = (select auth.uid())::text
    )
  )
);

drop policy if exists "Tikora post soundtrack visible to post audience" on storage.objects;
create policy "Tikora post soundtrack visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] in ('posts','drafts')
  and exists (
    select 1 from public.posts p
    where p.soundtrack_path = storage.objects.name
      and (storage.foldername(name))[2] = p.author_id::text
      and (
        p.author_id = (select auth.uid())
        or (
          p.status = 'published'
          and (
            p.visibility = 'public'
            or (p.visibility = 'followers' and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
            ))
          )
        )
      )
  )
);

-- Scheduled posts become visible only when this database-owned job publishes them.
create or replace function private.publish_due_tikora_posts()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, private
set row_security = off
as $$
declare
  v_count integer;
begin
  update public.posts
  set status = 'published',
      published_at = now(),
      scheduled_at = null
  where status = 'scheduled'
    and scheduled_at is not null
    and scheduled_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.publish_due_tikora_posts() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'tikora-publish-scheduled-posts';
    perform cron.schedule(
      'tikora-publish-scheduled-posts',
      '* * * * *',
      'select private.publish_due_tikora_posts();'
    );
  end if;
end;
$$;


-- Creator-owned playlists and collections for published video and photo posts.
create table if not exists public.creator_playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creator_playlists_owner_updated_idx
  on public.creator_playlists(owner_id, updated_at desc);

create table if not exists public.creator_playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.creator_playlists(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  added_at timestamptz not null default now(),
  unique(playlist_id, post_id)
);
create index if not exists creator_playlist_items_order_idx
  on public.creator_playlist_items(playlist_id, position, added_at);

alter table public.creator_playlists enable row level security;
alter table public.creator_playlist_items enable row level security;
revoke all on table public.creator_playlists from public, anon, authenticated;
revoke all on table public.creator_playlist_items from public, anon, authenticated;
grant select, insert, update, delete on table public.creator_playlists to authenticated;
grant select, insert, delete on table public.creator_playlist_items to authenticated;

create policy "playlists visible to their audience"
on public.creator_playlists for select to authenticated
using (
  owner_id = (select auth.uid())
  or (
    visibility = 'public'
    and private.is_tikora_account_active(owner_id)
    and not is_tikora_user_blocked(owner_id)
  )
  or (
    visibility = 'followers'
    and private.is_tikora_account_active(owner_id)
    and exists (
      select 1 from public.follows f
      where f.follower_id = (select auth.uid()) and f.followed_id = owner_id
    )
  )
);
create policy "creators manage their own playlists"
on public.creator_playlists for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "playlist items visible with playlist and post audience"
on public.creator_playlist_items for select to authenticated
using (
  exists (
    select 1
    from public.creator_playlists p
    join public.posts post on post.id = post_id
    where p.id = playlist_id
      and (
        p.owner_id = (select auth.uid())
        or (
          p.visibility = 'public'
          and private.is_tikora_account_active(p.owner_id)
          and not is_tikora_user_blocked(p.owner_id)
          and post.status = 'published'
          and (
            post.author_id = (select auth.uid())
            or post.visibility = 'public'
            or (post.visibility = 'followers' and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid()) and f.followed_id = post.author_id
            ))
          )
        )
        or (
          p.visibility = 'followers'
          and private.is_tikora_account_active(p.owner_id)
          and exists (
            select 1 from public.follows f
            where f.follower_id = (select auth.uid()) and f.followed_id = p.owner_id
          )
          and post.status = 'published'
          and (
            post.author_id = (select auth.uid())
            or post.visibility = 'public'
            or (post.visibility = 'followers' and exists (
              select 1 from public.follows pf
              where pf.follower_id = (select auth.uid()) and pf.followed_id = post.author_id
            ))
          )
        )
      )
  )
);
create policy "creators add their own posts to their playlists"
on public.creator_playlist_items for insert to authenticated
with check (
  exists (
    select 1 from public.creator_playlists p
    join public.posts post on post.id = post_id
    where p.id = playlist_id
      and p.owner_id = (select auth.uid())
      and post.author_id = (select auth.uid())
  )
);
create policy "creators remove items from their playlists"
on public.creator_playlist_items for delete to authenticated
using (
  exists (
    select 1 from public.creator_playlists p
    where p.id = playlist_id and p.owner_id = (select auth.uid())
  )
);


-- Optional WebVTT captions/subtitles and creator-supplied voiceover/audio tracks.
alter table public.posts add column if not exists subtitle_path text;
alter table public.post_drafts
  add column if not exists soundtrack_path text,
  add column if not exists subtitle_path text;

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'text/vtt')
where id = 'tikora-media'
  and not ('text/vtt' = any(allowed_mime_types));

drop policy if exists "creators manage their own post drafts" on public.post_drafts;
create policy "creators manage their own post drafts"
on public.post_drafts for all to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and (
    soundtrack_path is null
    or ((storage.foldername(soundtrack_path))[1] = 'drafts' and (storage.foldername(soundtrack_path))[2] = (select auth.uid())::text)
  )
  and (
    subtitle_path is null
    or ((storage.foldername(subtitle_path))[1] = 'drafts' and (storage.foldername(subtitle_path))[2] = (select auth.uid())::text)
  )
);

drop policy if exists "Tikora draft supporting media visible to owner" on storage.objects;
create policy "Tikora draft supporting media visible to owner"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'drafts'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.post_drafts d
    where d.owner_id = (select auth.uid())
      and (d.soundtrack_path = storage.objects.name or d.subtitle_path = storage.objects.name)
  )
);

drop policy if exists "Tikora post subtitles visible to post audience" on storage.objects;
create policy "Tikora post subtitles visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and exists (
    select 1 from public.posts p
    where p.subtitle_path = storage.objects.name
      and (storage.foldername(name))[2] = p.author_id::text
      and (
        p.author_id = (select auth.uid())
        or (
          p.status = 'published'
          and (
            p.visibility = 'public'
            or (p.visibility = 'followers' and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id
            ))
          )
        )
      )
  )
);



-- Server-side video processing queue. The worker uses a service-role credential;
-- authenticated clients can enqueue only media attached to their own video posts.
create table if not exists public.media_processing_jobs (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  source_path text not null,
  output_path text,
  status text not null default 'queued' check (status in ('queued','processing','ready','failed')),
  attempts smallint not null default 0 check (attempts between 0 and 5),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(post_id, source_path)
);
create index if not exists media_processing_jobs_queue_idx
  on public.media_processing_jobs(status, created_at)
  where status in ('queued','processing');
alter table public.media_processing_jobs enable row level security;
revoke all on public.media_processing_jobs from public, anon, authenticated;
grant select, insert on public.media_processing_jobs to authenticated;
create policy "creators enqueue their own video processing"
on public.media_processing_jobs for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.posts p
    where p.id = post_id
      and p.author_id = (select auth.uid())
      and p.media_type = 'video'
      and p.media_path = source_path
  )
);
create policy "creators view their own processing status"
on public.media_processing_jobs for select to authenticated
using (owner_id = (select auth.uid()));

create or replace function public.claim_next_tikora_media_job()
returns setof public.media_processing_jobs
language plpgsql
security definer
set search_path = ''
as $$
declare claimed public.media_processing_jobs;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  select * into claimed
  from public.media_processing_jobs
  where status = 'queued' and attempts < 5
  order by created_at
  for update skip locked
  limit 1;
  if not found then return; end if;
  update public.media_processing_jobs
    set status = 'processing', attempts = attempts + 1,
        error_message = null, updated_at = now()
    where id = claimed.id
    returning * into claimed;
  return next claimed;
end;
$$;
revoke all on function public.claim_next_tikora_media_job() from public, anon, authenticated;
grant execute on function public.claim_next_tikora_media_job() to service_role;

create or replace function public.enqueue_tikora_video_processing_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.media_type = 'video' and new.media_path is not null
     and new.status in ('published','scheduled') then
    insert into public.media_processing_jobs(post_id, owner_id, source_path)
    values (new.id, new.author_id, new.media_path)
    on conflict (post_id, source_path) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists enqueue_tikora_video_processing on public.posts;
create trigger enqueue_tikora_video_processing
after insert on public.posts
for each row execute function public.enqueue_tikora_video_processing_job();

-- Report licensed music exports only when a post is actually published.
-- Scheduled posts enter this queue when the scheduler changes status to published.
create table if not exists public.licensed_music_usage_jobs (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null unique references public.posts(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  track_ids text[] not null,
  platform text not null default 'OTHER' check (platform in ('YOUTUBE','TWITTER','TWITCH','FACEBOOK','INSTAGRAM','TIKTOK','OTHER','LOCAL')),
  status text not null default 'queued' check (status in ('queued','processing','reported','failed')),
  attempts smallint not null default 0 check (attempts between 0 and 5),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists licensed_music_usage_jobs_queue_idx
  on public.licensed_music_usage_jobs(status, created_at)
  where status in ('queued','processing');
alter table public.licensed_music_usage_jobs enable row level security;
revoke all on public.licensed_music_usage_jobs from public, anon, authenticated;
grant select on public.licensed_music_usage_jobs to authenticated;
create policy "creators view their licensed music reporting status"
on public.licensed_music_usage_jobs for select to authenticated
using (owner_id = (select auth.uid()));

create or replace function public.claim_next_tikora_music_usage_job()
returns setof public.licensed_music_usage_jobs
language plpgsql
security definer
set search_path = ''
as $$
declare claimed public.licensed_music_usage_jobs;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  select * into claimed
  from public.licensed_music_usage_jobs
  where status = 'queued' and attempts < 5
  order by created_at
  for update skip locked
  limit 1;
  if not found then return; end if;
  update public.licensed_music_usage_jobs
    set status = 'processing', attempts = attempts + 1,
        error_message = null, updated_at = now()
    where id = claimed.id
    returning * into claimed;
  return next claimed;
end;
$$;
revoke all on function public.claim_next_tikora_music_usage_job() from public, anon, authenticated;
grant execute on function public.claim_next_tikora_music_usage_job() to service_role;

create or replace function public.enqueue_tikora_licensed_music_usage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and coalesce(array_length(new.licensed_music_track_ids, 1), 0) > 0 then
    insert into public.licensed_music_usage_jobs(post_id, owner_id, track_ids, platform)
    values (new.id, new.author_id, new.licensed_music_track_ids, 'OTHER')
    on conflict (post_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists enqueue_tikora_licensed_music_usage on public.posts;
create trigger enqueue_tikora_licensed_music_usage
after insert or update of status, licensed_music_track_ids on public.posts
for each row execute function public.enqueue_tikora_licensed_music_usage();
