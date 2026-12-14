-- Ephemeral creator stories with audience-aware access and view tracking.

create table if not exists public.creator_stories (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  media_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  caption text not null default '' check (char_length(caption) <= 180),
  audience text not null default 'public' check (audience in ('public','followers')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists creator_stories_active_idx
  on public.creator_stories(expires_at, creator_id, created_at desc);

create table if not exists public.story_views (
  story_id uuid not null references public.creator_stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

create index if not exists story_views_viewer_idx
  on public.story_views(viewer_id, viewed_at desc);

alter table public.creator_stories enable row level security;
alter table public.story_views enable row level security;

-- The server fixes the lifetime on insert; callers cannot create permanent stories.
create or replace function public.set_tikora_story_expiration()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  return new;
end;
$$;

drop trigger if exists tikora_set_story_expiration on public.creator_stories;
create trigger tikora_set_story_expiration
before insert on public.creator_stories
for each row execute function public.set_tikora_story_expiration();

create policy "active stories visible to their audience"
on public.creator_stories for select to authenticated
using (
  expires_at > now()
  and (
    creator_id = auth.uid()
    or audience = 'public'
    or (
      audience = 'followers'
      and exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid()
          and f.followed_id = creator_id
      )
    )
  )
);

create policy "creators publish stories as themselves"
on public.creator_stories for insert to authenticated
with check (
  creator_id = auth.uid()
  and media_path like ('stories/' || auth.uid()::text || '/%')
);

create policy "creators delete their own stories"
on public.creator_stories for delete to authenticated
using (creator_id = auth.uid());

create policy "viewers see their own views and creators see views of their stories"
on public.story_views for select to authenticated
using (
  viewer_id = auth.uid()
  or exists (
    select 1 from public.creator_stories s
    where s.id = story_id and s.creator_id = auth.uid()
  )
);

create policy "viewers record a view of an accessible story"
on public.story_views for insert to authenticated
with check (
  viewer_id = auth.uid()
  and exists (
    select 1 from public.creator_stories s
    where s.id = story_id
      and s.creator_id <> auth.uid()
      and s.expires_at > now()
      and (
        s.audience = 'public'
        or (
          s.audience = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid()
              and f.followed_id = s.creator_id
          )
        )
      )
  )
);

create policy "users upload their own story media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'stories'
  and (storage.foldername(name))[2] = auth.uid()::text
);

create policy "story media visible to the same audience as its story"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'stories'
  and exists (
    select 1 from public.creator_stories s
    where s.media_path = storage.objects.name
      and s.expires_at > now()
      and (
        s.creator_id = auth.uid()
        or s.audience = 'public'
        or (
          s.audience = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid()
              and f.followed_id = s.creator_id
          )
        )
      )
  )
);

grant select, insert, delete on public.creator_stories to authenticated;
grant select, insert on public.story_views to authenticated;


-- Publish story events so authenticated clients can refresh their rail in real time.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'creator_stories'
  ) then
    alter publication supabase_realtime add table public.creator_stories;
  end if;
end;
$$;
