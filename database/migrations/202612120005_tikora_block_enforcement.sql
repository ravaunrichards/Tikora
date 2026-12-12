-- TIKORA block enforcement.
-- Blocks are enforced at the database boundary, not only hidden in the UI.
-- Apply after 202612120004_tikora_trust_safety_comments.sql.

-- A blocked relationship is private to the blocker and suppresses the other
-- account's profile from their view in both directions.
drop policy if exists "TIKORA block profile visibility" on public.profiles;
create policy "TIKORA block profile visibility" on public.profiles
  as restrictive for select to anon, authenticated
  using (
    id = (select auth.uid())
    or not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = profiles.id)
         or (b.blocked_id = (select auth.uid()) and b.blocker_id = profiles.id)
    )
  );

drop policy if exists "TIKORA block post visibility" on public.posts;
create policy "TIKORA block post visibility" on public.posts
  as restrictive for select to anon, authenticated
  using (
    author_id = (select auth.uid())
    or not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = posts.author_id)
         or (b.blocked_id = (select auth.uid()) and b.blocker_id = posts.author_id)
    )
  );

drop policy if exists "TIKORA block comment visibility" on public.post_comments;
create policy "TIKORA block comment visibility" on public.post_comments
  as restrictive for select to anon, authenticated
  using (
    author_id = (select auth.uid())
    or (
      not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id = post_comments.author_id)
           or (b.blocked_id = (select auth.uid()) and b.blocker_id = post_comments.author_id)
      )
      and not exists (
        select 1 from public.posts p
        join public.user_blocks b
          on (b.blocker_id = (select auth.uid()) and b.blocked_id = p.author_id)
          or (b.blocked_id = (select auth.uid()) and b.blocker_id = p.author_id)
        where p.id = post_comments.post_id
      )
    )
  );

drop policy if exists "TIKORA block like visibility" on public.post_likes;
create policy "TIKORA block like visibility" on public.post_likes
  as restrictive for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or not exists (
      select 1
      from public.posts p
      join public.user_blocks b
        on (b.blocker_id = (select auth.uid()) and b.blocked_id in (p.author_id, post_likes.user_id))
        or (b.blocked_id = (select auth.uid()) and b.blocker_id in (p.author_id, post_likes.user_id))
      where p.id = post_likes.post_id
    )
  );

drop policy if exists "TIKORA block follow visibility" on public.follows;
create policy "TIKORA block follow visibility" on public.follows
  as restrictive for select to anon, authenticated
  using (
    follower_id = (select auth.uid())
    or (
      not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id in (follows.follower_id, follows.following_id))
           or (b.blocked_id = (select auth.uid()) and b.blocker_id in (follows.follower_id, follows.following_id))
      )
    )
  );

-- Prevent a blocked user from creating comments on the blocker's posts.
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
        and not exists (
          select 1 from public.user_blocks b
          where (b.blocker_id = p.author_id and b.blocked_id = (select auth.uid()))
             or (b.blocked_id = p.author_id and b.blocker_id = (select auth.uid()))
        )
    )
  );
