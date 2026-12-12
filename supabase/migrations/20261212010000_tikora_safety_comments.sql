-- TIKORA Phase 1/26 foundation: trust-and-safety visibility controls and comments.
-- Apply only to the dedicated TIKORA Supabase project after the existing core social migration.
-- This migration is additive and intentionally preserves existing tables and policies.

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

-- A restrictive policy is combined with the existing permissive core policies.
-- It prevents suspended/banned authors and removed content from being exposed in
-- public feeds, while still allowing an author to inspect their own content.
drop policy if exists "TIKORA active account visibility" on public.profiles;
create policy "TIKORA active account visibility" on public.profiles
  as restrictive for select to anon, authenticated
  using (id = (select auth.uid()) or account_status = 'active');

drop policy if exists "TIKORA active author visibility" on public.posts;
create policy "TIKORA active author visibility" on public.posts
  as restrictive for select to anon, authenticated
  using (
    (author_id = (select auth.uid()))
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
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = post_comments.author_id)
         or (b.blocker_id = post_comments.author_id and b.blocked_id = (select auth.uid()))
    )
  );

drop policy if exists "TIKORA users create own comments" on public.post_comments;
create policy "TIKORA users create own comments" on public.post_comments
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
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
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = (select author_id from public.posts where id = post_id))
         or (b.blocker_id = (select author_id from public.posts where id = post_id) and b.blocked_id = (select auth.uid()))
    )
  );

drop policy if exists "TIKORA authors update own comments" on public.post_comments;
create policy "TIKORA authors update own comments" on public.post_comments
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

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
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.account_status = 'active'
    )
  );

grant select, insert, update, delete on public.post_comments to authenticated;
grant select on public.post_comments to anon;
grant select, insert, delete on public.user_blocks to authenticated;
grant select, insert on public.content_reports to authenticated;

-- Moderation state changes and report review must be performed by a trusted
-- server/admin role; no client-side update policy is intentionally provided.
