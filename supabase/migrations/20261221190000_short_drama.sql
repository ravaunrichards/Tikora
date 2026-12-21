-- Short Drama: creator-owned series and episodes with public playback and owner-only publishing.
create table if not exists public.short_drama_series (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 90),
  synopsis text not null default '' check (char_length(synopsis) <= 500),
  genre text not null default 'Drama' check (char_length(genre) <= 40),
  cover_url text,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.short_drama_episodes (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.short_drama_series(id) on delete cascade,
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  episode_number integer not null check (episode_number > 0),
  video_url text not null,
  thumbnail_url text,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 7200),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  unique(series_id, episode_number)
);
create index if not exists short_drama_series_creator_idx on public.short_drama_series(creator_id, created_at desc);
create index if not exists short_drama_episodes_series_idx on public.short_drama_episodes(series_id, episode_number);
create index if not exists short_drama_episodes_feed_idx on public.short_drama_episodes(created_at desc) where published = true;

alter table public.short_drama_series enable row level security;
alter table public.short_drama_episodes enable row level security;
drop policy if exists "Published drama series are viewable" on public.short_drama_series;
create policy "Published drama series are viewable" on public.short_drama_series for select using (published = true or creator_id = auth.uid());
drop policy if exists "Creators manage their drama series" on public.short_drama_series;
create policy "Creators manage their drama series" on public.short_drama_series for all to authenticated using (creator_id = auth.uid()) with check (creator_id = auth.uid());
drop policy if exists "Published drama episodes are viewable" on public.short_drama_episodes;
create policy "Published drama episodes are viewable" on public.short_drama_episodes for select using (published = true or creator_id = auth.uid());
drop policy if exists "Creators manage their drama episodes" on public.short_drama_episodes;
create policy "Creators manage their drama episodes" on public.short_drama_episodes for all to authenticated using (creator_id = auth.uid()) with check (
  creator_id = auth.uid() and exists (
    select 1 from public.short_drama_series s where s.id = series_id and s.creator_id = auth.uid()
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('short-drama-videos', 'short-drama-videos', true, 262144000, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Short drama videos are publicly readable" on storage.objects;
create policy "Short drama videos are publicly readable" on storage.objects for select using (bucket_id = 'short-drama-videos');
drop policy if exists "Creators upload their own short drama videos" on storage.objects;
create policy "Creators upload their own short drama videos" on storage.objects for insert to authenticated with check (bucket_id = 'short-drama-videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Creators update their own short drama videos" on storage.objects;
create policy "Creators update their own short drama videos" on storage.objects for update to authenticated using (bucket_id = 'short-drama-videos' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'short-drama-videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Creators delete their own short drama videos" on storage.objects;
create policy "Creators delete their own short drama videos" on storage.objects for delete to authenticated using (bucket_id = 'short-drama-videos' and (storage.foldername(name))[1] = auth.uid()::text);

grant select, insert, update, delete on public.short_drama_series to authenticated;
grant select on public.short_drama_series to anon;
grant select, insert, update, delete on public.short_drama_episodes to authenticated;
grant select on public.short_drama_episodes to anon;
