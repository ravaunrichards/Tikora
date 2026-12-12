-- TIKORA active-account publishing guard.
-- A valid session alone is not sufficient to publish: the account must be active.

drop policy if exists "TIKORA active accounts publish posts" on public.posts;
create policy "TIKORA active accounts publish posts"
  on public.posts as restrictive for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and moderation_status = 'visible'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.account_status = 'active'
    )
  );

drop policy if exists "TIKORA active accounts upload media" on storage.objects;
create policy "TIKORA active accounts upload media"
  on storage.objects as restrictive for insert to authenticated
  with check (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.account_status = 'active'
    )
  );


-- A SECURITY DEFINER predicate evaluates the target post and block relationship
-- without being short-circuited by the caller's own post/profile read policies.
create or replace function private.tikora_can_comment_on_post(target_post_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $comment_guard$
  select auth.uid() is not null
    and exists (
      select 1
      from public.posts p
      join public.profiles author on author.id = p.author_id
      where p.id = target_post_id
        and p.visibility = 'public'
        and p.moderation_status = 'visible'
        and author.account_status = 'active'
        and not private.tikora_accounts_block_each_other(p.author_id)
    )
    and exists (
      select 1 from public.profiles commenter
      where commenter.id = auth.uid() and commenter.account_status = 'active'
    );
$comment_guard$;

revoke all on function private.tikora_can_comment_on_post(uuid) from public;
grant execute on function private.tikora_can_comment_on_post(uuid) to authenticated;

drop policy if exists "TIKORA comment target allowed" on public.post_comments;
create policy "TIKORA comment target allowed"
  on public.post_comments as restrictive for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and moderation_status = 'visible'
    and private.tikora_can_comment_on_post(post_id)
  );
