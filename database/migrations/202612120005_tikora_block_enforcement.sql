-- TIKORA block enforcement.
-- Blocks are enforced at the database boundary, not only hidden in the UI.
-- Apply after 202612120004_tikora_trust_safety_comments.sql.

-- SECURITY DEFINER lets row policies check both directions without granting
-- direct SELECT access to another user's private block list.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.tikora_accounts_block_each_other(target_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $tikora$
  select auth.uid() is not null and exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = target_user_id)
       or (b.blocked_id = auth.uid() and b.blocker_id = target_user_id)
  );
$tikora$;
revoke all on function private.tikora_accounts_block_each_other(uuid) from public;
grant execute on function private.tikora_accounts_block_each_other(uuid) to anon, authenticated;

-- A blocked relationship is private to the blocker and suppresses the other
-- account's profile from their view in both directions.
drop policy if exists "TIKORA block profile visibility" on public.profiles;
create policy "TIKORA block profile visibility" on public.profiles
  as restrictive for select to anon, authenticated
  using (
    id = (select auth.uid())
    or not private.tikora_accounts_block_each_other(profiles.id)
  );

drop policy if exists "TIKORA block post visibility" on public.posts;
create policy "TIKORA block post visibility" on public.posts
  as restrictive for select to anon, authenticated
  using (
    author_id = (select auth.uid())
    or not private.tikora_accounts_block_each_other(posts.author_id)
  );

drop policy if exists "TIKORA block comment visibility" on public.post_comments;
create policy "TIKORA block comment visibility" on public.post_comments
  as restrictive for select to anon, authenticated
  using (
    author_id = (select auth.uid())
    or (
      not private.tikora_accounts_block_each_other(post_comments.author_id)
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
    or not exists (select 1 from public.posts p where p.id = post_likes.post_id and (private.tikora_accounts_block_each_other(p.author_id) or private.tikora_accounts_block_each_other(post_likes.user_id)))
  );

drop policy if exists "TIKORA block follow visibility" on public.follows;
create policy "TIKORA block follow visibility" on public.follows
  as restrictive for select to anon, authenticated
  using (
    follower_id = (select auth.uid())
    or (
      not private.tikora_accounts_block_each_other(follows.follower_id) and not private.tikora_accounts_block_each_other(follows.following_id)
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
        and not private.tikora_accounts_block_each_other(p.author_id)
    )
  );
