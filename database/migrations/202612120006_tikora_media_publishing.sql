-- TIKORA media publishing foundation.
-- Original uploads only: transcoding, adaptive streaming and moderation review
-- remain separate release gates.

alter table public.posts
  add column if not exists media_url text,
  add column if not exists media_storage_path text,
  add column if not exists media_type text,
  add column if not exists thumbnail_url text,
  add column if not exists duration_ms integer;

alter table public.posts
  drop constraint if exists posts_content_check;
alter table public.posts
  add constraint posts_content_or_media_check
  check (
    char_length(content) <= 4000
    and (char_length(btrim(content)) > 0 or media_storage_path is not null)
  );

alter table public.posts
  drop constraint if exists posts_media_type_check;
alter table public.posts
  add constraint posts_media_type_check
  check (media_type is null or media_type in ('image','video'));

alter table public.posts
  drop constraint if exists posts_duration_ms_check;
alter table public.posts
  add constraint posts_duration_ms_check
  check (duration_ms is null or duration_ms between 0 and 600000);

-- Public playback URLs are intentional for published media. Upload and object
-- management remain owner-scoped by the first path segment (the auth user UUID).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tikora-media',
  'tikora-media',
  true,
  262144000,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "TIKORA upload own media" on storage.objects;
create policy "TIKORA upload own media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "TIKORA read own media objects" on storage.objects;
create policy "TIKORA read own media objects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "TIKORA update own media objects" on storage.objects;
create policy "TIKORA update own media objects"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "TIKORA delete own media objects" on storage.objects;
create policy "TIKORA delete own media objects"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "TIKORA posts reference own media" on public.posts;
create policy "TIKORA posts reference own media"
  on public.posts as restrictive for insert to authenticated
  with check (
    media_storage_path is null
    or (
      media_storage_path like (select auth.uid())::text || '/%'
      and media_url is not null
      and media_type in ('image','video')
    )
  );

drop policy if exists "TIKORA updates retain own media" on public.posts;
create policy "TIKORA updates retain own media"
  on public.posts as restrictive for update to authenticated
  using (
    media_storage_path is null
    or media_storage_path like (select auth.uid())::text || '/%'
  )
  with check (
    media_storage_path is null
    or (
      media_storage_path like (select auth.uid())::text || '/%'
      and media_url is not null
      and media_type in ('image','video')
    )
  );
