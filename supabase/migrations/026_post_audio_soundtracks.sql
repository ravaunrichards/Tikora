-- Creator-owned post soundtracks. Keep audio separate from image/video media
-- so existing media_type constraints and video-gifting rules remain unchanged.

alter table public.posts
  add column if not exists soundtrack_path text;

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm',
  'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a',
  'audio/aac', 'audio/x-aac', 'audio/wav', 'audio/x-wav', 'audio/wave',
  'audio/ogg', 'audio/webm'
]
where id = 'tikora-media';

create policy "Tikora post soundtrack visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'posts'
  and exists (
    select 1 from public.posts p
    where p.soundtrack_path = storage.objects.name
      and (
        p.author_id = auth.uid()
        or p.visibility = 'public'
        or (
          p.visibility = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.followed_id = p.author_id
          )
        )
      )
  )
);

comment on column public.posts.soundtrack_path is
  'Private Tikora storage object path for creator-uploaded audio attached to this post. Audience access is enforced by Storage RLS.';
