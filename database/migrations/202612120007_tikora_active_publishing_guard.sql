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
