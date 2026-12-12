-- TIKORA trust-and-safety and comments foundation.
-- Apply after database/migrations/202612120003_tikora_core_social_product.sql.
-- Additive migration: existing product tables and working policies are preserved.

alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active','suspended','banned','under_review'));

alter table public.posts
  add column if not exists moderation_status text not null default 'visible'
    check (moderation_status in ('visible','limited','removed'));

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.post_comments(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  moderation_status text not null default 'visible'
    check (moderation_status in ('visible','limited','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('profile','post','comment','live_session','message')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 100),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','reviewing','actioned','dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists post_comments_post_created_idx
  on public.post_comments (post_id, created_at desc);
create index if not exists post_comments_parent_idx
  on public.post_comments (parent_id, created_at);
create index if not exists content_reports_status_created_idx
  on public.content_reports (status, created_at desc);
create index if not exists user_blocks_blocked_idx
  on public.user_blocks (blocked_id, blocker_id);

alter table public.post_comments enable row level security;
alter table public.user_blocks enable row level security;
alter table public.content_reports enable row level security;

-- Restrictive policies are ANDed with the existing permissive read policies.
-- Users can inspect their own account/content; others only see active/visible data.
drop policy if exists "TIKORA active account visibility" on public.profiles;
create policy "TIKORA active account visibility" on public.profiles
  as restrictive for select to anon, authenticated
  using (id = (select auth.uid()) or account_status = 'active');

drop policy if exists "TIKORA active author visibility" on public.posts;
create policy "TIKORA active author visibility" on public.posts
  as restrictive for select to anon, authenticated
  using (
    author_id = (select auth.uid())
    or (
      moderation_status = 'visible'
      and exists (
        select 1 from public.profiles p
        where p.id = posts.author_id and p.account_status = 'active'
      )
    )
  );

drop policy if exists "TIKORA visible comment reads" on public.post_comments;
create policy "TIKORA visible comment reads" on public.post_comments
  for select to anon, authenticated
  using (
    moderation_status = 'visible'
    and exists (
      select 1 from public.posts p
      join public.profiles author on author.id = p.author_id
      where p.id = post_comments.post_id
        and p.moderation_status = 'visible'
        and author.account_status = 'active'
        and (p.visibility = 'public' or p.author_id = (select auth.uid()))
    )
    and exists (
      select 1 from public.profiles commenter
      where commenter.id = post_comments.author_id
        and commenter.account_status = 'active'
    )
  );

drop policy if exists "TIKORA users create own comments" on public.post_comments;
create policy "TIKORA users create own comments" on public.post_comments
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and moderation_status = 'visible'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.account_status = 'active'
    )
    and exists (
      select 1 from public.posts p
      join public.profiles author on author.id = p.author_id
      where p.id = post_comments.post_id
        and p.visibility = 'public'
        and p.moderation_status = 'visible'
        and author.account_status = 'active'
    )
  );

drop policy if exists "TIKORA authors update own comments" on public.post_comments;
create policy "TIKORA authors update own comments" on public.post_comments
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) and moderation_status = 'visible');

drop policy if exists "TIKORA authors delete own comments" on public.post_comments;
create policy "TIKORA authors delete own comments" on public.post_comments
  for delete to authenticated
  using (author_id = (select auth.uid()));

drop policy if exists "TIKORA users see own block list" on public.user_blocks;
create policy "TIKORA users see own block list" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists "TIKORA users block accounts" on public.user_blocks;
create policy "TIKORA users block accounts" on public.user_blocks
  for insert to authenticated
  with check (
    blocker_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = blocked_id and p.account_status = 'active'
    )
  );

drop policy if exists "TIKORA users unblock accounts" on public.user_blocks;
create policy "TIKORA users unblock accounts" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists "TIKORA reporters read own reports" on public.content_reports;
create policy "TIKORA reporters read own reports" on public.content_reports
  for select to authenticated using (reporter_id = (select auth.uid()));

drop policy if exists "TIKORA active users submit reports" on public.content_reports;
create policy "TIKORA active users submit reports" on public.content_reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.account_status = 'active'
    )
  );


-- Extend moderation visibility to social graph and existing LIVE surfaces.
drop policy if exists "TIKORA active likes visibility" on public.post_likes;
create policy "TIKORA active likes visibility" on public.post_likes
  as restrictive for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (
      exists (
        select 1 from public.profiles liker
        where liker.id = post_likes.user_id and liker.account_status = 'active'
      )
      and exists (
        select 1 from public.posts p
        join public.profiles author on author.id = p.author_id
        where p.id = post_likes.post_id
          and p.moderation_status = 'visible'
          and author.account_status = 'active'
      )
    )
  );

drop policy if exists "TIKORA active follows visibility" on public.follows;
create policy "TIKORA active follows visibility" on public.follows
  as restrictive for select to anon, authenticated
  using (
    follower_id = (select auth.uid())
    or (
      exists (select 1 from public.profiles a where a.id = follows.follower_id and a.account_status = 'active')
      and exists (select 1 from public.profiles b where b.id = follows.following_id and b.account_status = 'active')
    )
  );

drop policy if exists "TIKORA active LIVE host visibility" on public.live_sessions;
create policy "TIKORA active LIVE host visibility" on public.live_sessions
  as restrictive for select to anon, authenticated
  using (
    host_user_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = live_sessions.host_user_id and p.account_status = 'active'
    )
  );

drop policy if exists "TIKORA active LIVE participant visibility" on public.live_participants;
create policy "TIKORA active LIVE participant visibility" on public.live_participants
  as restrictive for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      exists (
        select 1 from public.profiles participant
        where participant.id = live_participants.user_id and participant.account_status = 'active'
      )
      and exists (
        select 1 from public.live_sessions s
        join public.profiles host on host.id = s.host_user_id
        where s.id = live_participants.session_id and host.account_status = 'active'
      )
    )
  );

drop policy if exists "TIKORA active LIVE chat visibility" on public.live_chat_messages;
create policy "TIKORA active LIVE chat visibility" on public.live_chat_messages
  as restrictive for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (
      exists (
        select 1 from public.profiles speaker
        where speaker.id = live_chat_messages.user_id and speaker.account_status = 'active'
      )
      and exists (
        select 1 from public.live_sessions s
        join public.profiles host on host.id = s.host_user_id
        where s.id = live_chat_messages.session_id and host.account_status = 'active'
      )
    )
  );

drop policy if exists "TIKORA active LIVE gift visibility" on public.live_gifts;
create policy "TIKORA active LIVE gift visibility" on public.live_gifts
  as restrictive for select to anon, authenticated
  using (
    exists (
      select 1 from public.live_sessions s
      join public.profiles host on host.id = s.host_user_id
      where s.id = live_gifts.session_id and host.account_status = 'active'
    )
    and exists (select 1 from public.profiles sender where sender.id = live_gifts.sender_user_id and sender.account_status = 'active')
    and exists (select 1 from public.profiles recipient where recipient.id = live_gifts.recipient_user_id and recipient.account_status = 'active')
  );

drop policy if exists "TIKORA active LIVE battle visibility" on public.live_battles;
create policy "TIKORA active LIVE battle visibility" on public.live_battles
  as restrictive for select to anon, authenticated
  using (
    exists (
      select 1 from public.live_sessions s
      join public.profiles host on host.id = s.host_user_id
      where s.id = live_battles.session_id and host.account_status = 'active'
    )
  );

-- Lock moderation fields away from end-user updates. The previous core migration
-- grants table-level update; revoke it before granting only editable user columns.
revoke update on public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url, is_private, updated_at)
  on public.profiles to authenticated;

revoke update on public.posts from authenticated;
grant update (content, visibility, updated_at) on public.posts to authenticated;

-- Column-scoped grants prevent clients setting comment moderation fields or
-- report review status/identity during inserts or updates.
revoke insert, update on public.post_comments from authenticated;
grant insert (post_id, author_id, parent_id, content) on public.post_comments to authenticated;
grant update (content, updated_at) on public.post_comments to authenticated;
grant delete on public.post_comments to authenticated;
grant select on public.post_comments to anon, authenticated;

revoke insert, update, delete on public.content_reports from authenticated;
grant insert (reporter_id, target_type, target_id, reason, details)
  on public.content_reports to authenticated;
grant select on public.content_reports to authenticated;

grant select, insert, delete on public.user_blocks to authenticated;

-- Moderation state and report review changes are reserved for trusted server/admin
-- code using a server-only key. Never expose that key to a client bundle.
