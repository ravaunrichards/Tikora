-- Durable social interactions and private media storage.
-- Run after 001, 002 and 003. All media object paths are scoped to the authenticated owner.

alter table public.posts
  add column if not exists media_path text;

alter table public.comments
  add column if not exists media_path text;

create table if not exists public.post_reposts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.post_bookmarks (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.dm_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  media_path text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id),
  check (char_length(body) <= 2000),
  check (body <> '' or media_path is not null)
);

create index if not exists dm_messages_sender_created_idx
  on public.dm_messages(sender_id, recipient_id, created_at desc);
create index if not exists dm_messages_recipient_created_idx
  on public.dm_messages(recipient_id, sender_id, created_at desc);
create index if not exists post_reposts_user_created_idx
  on public.post_reposts(user_id, created_at desc);
create index if not exists post_bookmarks_user_created_idx
  on public.post_bookmarks(user_id, created_at desc);

alter table public.post_reposts enable row level security;
alter table public.post_bookmarks enable row level security;
alter table public.dm_messages enable row level security;

create policy "reposts are visible with their source post"
on public.post_reposts for select
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.posts p
    where p.id = post_id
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
create policy "users create their own reposts"
on public.post_reposts for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.posts p
    where p.id = post_id
      and (
        p.visibility = 'public'
        or p.author_id = auth.uid()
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
create policy "users delete their own reposts"
on public.post_reposts for delete
using (user_id = auth.uid());

create policy "users view their own bookmarks"
on public.post_bookmarks for select
using (user_id = auth.uid());
create policy "users create their own bookmarks"
on public.post_bookmarks for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.posts p
    where p.id = post_id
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
create policy "users delete their own bookmarks"
on public.post_bookmarks for delete
using (user_id = auth.uid());

create policy "messages visible to sender or recipient"
on public.dm_messages for select
using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy "users send direct messages as themselves"
on public.dm_messages for insert
with check (
  sender_id = auth.uid()
  and recipient_id <> auth.uid()
  and exists (select 1 from public.profiles p where p.id = recipient_id)
);
create policy "recipients mark messages as read"
on public.dm_messages for update
using (recipient_id = auth.uid())
with check (recipient_id = auth.uid());

-- Private bucket: signed URLs are minted for objects the current user may read.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tikora-media',
  'tikora-media',
  false,
  26214400,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "users upload their own Tikora media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[2] = auth.uid()::text
  and (storage.foldername(name))[1] in ('posts','comments','messages','profiles')
);

create policy "Tikora post media visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (
    (
      (storage.foldername(name))[1] = 'posts'
      and exists (
        select 1 from public.posts p
        where p.media_path = storage.objects.name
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
    )
    or (
      (storage.foldername(name))[1] = 'comments'
      and exists (
        select 1
        from public.comments c
        join public.posts p on p.id = c.post_id
        where c.media_path = storage.objects.name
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
    )
    or (
      (storage.foldername(name))[1] = 'messages'
      and exists (
        select 1 from public.dm_messages m
        where m.media_path = storage.objects.name
          and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
      )
    )
    or (
      (storage.foldername(name))[1] = 'profiles'
      and (storage.foldername(name))[2] = auth.uid()::text
    )
  )
);

create policy "users update their own Tikora media"
on storage.objects for update to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[2] = auth.uid()::text
)
with check (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[2] = auth.uid()::text
);

create policy "users delete their own Tikora media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[2] = auth.uid()::text
);
