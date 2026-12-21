-- Tikora Short Drama: series, episodic video and creator publishing.
create table if not exists public.short_drama_series (
 id uuid primary key default gen_random_uuid(),
 creator_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 90),
 synopsis text not null default '' check (char_length(synopsis) <= 500),
 category text not null default 'Drama' check (category in ('Romance','Drama','Thriller','Comedy','Action','Mystery')),
 cover_path text, is_published boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists short_drama_series_published_idx on public.short_drama_series (is_published, created_at desc);
create table if not exists public.short_drama_episodes (
 id uuid primary key default gen_random_uuid(),
 series_id uuid not null references public.short_drama_series(id) on delete cascade,
 creator_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 90),
 description text, episode_number integer not null check (episode_number > 0),
 video_path text not null, duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 3600),
 is_published boolean not null default false, created_at timestamptz not null default now(),
 unique (series_id, episode_number)
);
create index if not exists short_drama_episodes_series_idx on public.short_drama_episodes (series_id, episode_number);
alter table public.short_drama_series enable row level security;
alter table public.short_drama_episodes enable row level security;
drop policy if exists "Published short drama series are viewable" on public.short_drama_series;
create policy "Published short drama series are viewable" on public.short_drama_series for select to anon, authenticated using (is_published or creator_id = (select auth.uid()));
drop policy if exists "Creators manage own short drama series" on public.short_drama_series;
create policy "Creators manage own short drama series" on public.short_drama_series for all to authenticated using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));
drop policy if exists "Published short drama episodes are viewable" on public.short_drama_episodes;
create policy "Published short drama episodes are viewable" on public.short_drama_episodes for select to anon, authenticated using (is_published or creator_id = (select auth.uid()));
drop policy if exists "Creators manage own short drama episodes" on public.short_drama_episodes;
create policy "Creators manage own short drama episodes" on public.short_drama_episodes for all to authenticated using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('short-drama','short-drama',true,1073741824,array['video/mp4','video/webm','video/quicktime']) on conflict (id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Creators upload own short drama videos" on storage.objects;
create policy "Creators upload own short drama videos" on storage.objects for insert to authenticated with check (bucket_id='short-drama' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators update own short drama videos" on storage.objects;
create policy "Creators update own short drama videos" on storage.objects for update to authenticated using (bucket_id='short-drama' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='short-drama' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators delete own short drama videos" on storage.objects;
create policy "Creators delete own short drama videos" on storage.objects for delete to authenticated using (bucket_id='short-drama' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Published short drama videos are public" on storage.objects;
create policy "Published short drama videos are public" on storage.objects for select to anon,authenticated using (bucket_id='short-drama');
