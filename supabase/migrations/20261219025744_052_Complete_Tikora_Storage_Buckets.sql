-- Keep Tikora's two intentional private buckets in sync with the app's media model.
-- tikora-media holds profiles, posts, comments, messages, stories and post soundtracks.
-- tikora-replays holds LiveKit MP4 recordings. Do not split tikora-media into duplicate buckets:
-- existing object paths and audience-aware policies depend on this shared bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('tikora-media', 'tikora-media', false, 26214400, array[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/webm',
    'audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/m4a',
    'audio/aac','audio/x-aac','audio/wav','audio/x-wav','audio/wave',
    'audio/ogg','audio/webm'
  ]),
  ('tikora-replays', 'tikora-replays', false, 52428800, array['video/mp4'])
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Replays remain private. Authenticated clients can read a replay only when its
-- live_recordings row grants the same owner/public/follower visibility.
drop policy if exists "Tikora replay media visible to recording audience" on storage.objects;
create policy "Tikora replay media visible to recording audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-replays'
  and (storage.foldername(name))[1] = 'live-recordings'
  and exists (
    select 1
    from public.live_recordings r
    where r.storage_path = storage.objects.name
      and r.status = 'ready'
      and (
        r.host_id = (select auth.uid())
        or r.visibility = 'public'
        or (
          r.visibility = 'followers'
          and exists (
            select 1
            from public.follows f
            where f.follower_id = (select auth.uid())
              and f.followed_id = r.host_id
          )
        )
      )
  )
);

-- A creator may remove only files inside their own recording folder.
-- Egress writes are performed by the trusted LiveKit/S3 credentials, not by clients.
drop policy if exists "Creators delete their own Tikora replay files" on storage.objects;
create policy "Creators delete their own Tikora replay files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tikora-replays'
  and (storage.foldername(name))[1] = 'live-recordings'
  and (storage.foldername(name))[2] = (select auth.uid())::text
);
