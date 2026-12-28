-- Private, host-owned GameWave replay storage inside the canonical TIKORA project.
-- Upload is performed by the authenticated GameWave client; no second recording
-- service, public bucket, service-role browser key or LIVE room FK is introduced.

begin;

create table if not exists public.gamewave_recordings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  host_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'GameWave replay'
    check (char_length(btrim(title)) between 1 and 120),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('video/webm','video/mp4')),
  file_size_bytes bigint not null check (file_size_bytes between 1 and 52428800),
  duration_seconds integer not null check (duration_seconds between 1 and 86400),
  status text not null default 'uploading'
    check (status in ('uploading','ready','failed','deleting')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gamewave_recordings_storage_path_owner check (
    storage_path = host_user_id::text || '/' || id::text ||
      case when mime_type = 'video/mp4' then '.mp4' else '.webm' end
  )
);

create index if not exists gamewave_recordings_room_host_created_idx
  on public.gamewave_recordings(room_id, host_user_id, created_at desc);

alter table public.gamewave_recordings enable row level security;
revoke all on table public.gamewave_recordings from public, anon, authenticated;
grant select, insert, update, delete on table public.gamewave_recordings to authenticated;
grant select, insert, update, delete on table public.gamewave_recordings to service_role;

drop policy if exists gamewave_recordings_select_host on public.gamewave_recordings;
create policy gamewave_recordings_select_host
  on public.gamewave_recordings
  for select to authenticated
  using (host_user_id = (select auth.uid()));

drop policy if exists gamewave_recordings_insert_room_host on public.gamewave_recordings;
create policy gamewave_recordings_insert_room_host
  on public.gamewave_recordings
  for insert to authenticated
  with check (
    host_user_id = (select auth.uid())
    and exists (
      select 1 from public.gamewave_rooms r
      where r.id = gamewave_recordings.room_id
        and r.host_user_id = (select auth.uid())
    )
  );

drop policy if exists gamewave_recordings_update_host on public.gamewave_recordings;
create policy gamewave_recordings_update_host
  on public.gamewave_recordings
  for update to authenticated
  using (host_user_id = (select auth.uid()))
  with check (
    host_user_id = (select auth.uid())
    and exists (
      select 1 from public.gamewave_rooms r
      where r.id = gamewave_recordings.room_id
        and r.host_user_id = (select auth.uid())
    )
  );

drop policy if exists gamewave_recordings_delete_host on public.gamewave_recordings;
create policy gamewave_recordings_delete_host
  on public.gamewave_recordings
  for delete to authenticated
  using (host_user_id = (select auth.uid()));

-- Each owner's object path starts with their immutable auth user UUID.
-- The metadata row must exist in uploading/ready state before an object can
-- be inserted, read or replaced. The bucket is never public.
insert into storage.buckets as existing_bucket (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gamewave-replays',
  'gamewave-replays',
  false,
  52428800,
  array['video/webm','video/mp4']
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = least(coalesce(existing_bucket.file_size_limit, excluded.file_size_limit), excluded.file_size_limit),
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists gamewave_replays_insert_owned_upload on storage.objects;
create policy gamewave_replays_insert_owned_upload
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'gamewave-replays'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.gamewave_recordings r
      where r.storage_path = storage.objects.name
        and r.host_user_id = (select auth.uid())
        and r.status = 'uploading'
    )
  );

drop policy if exists gamewave_replays_update_owned_upload on storage.objects;
create policy gamewave_replays_update_owned_upload
  on storage.objects
  for update to authenticated
  using (
    bucket_id = 'gamewave-replays'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.gamewave_recordings r
      where r.storage_path = storage.objects.name
        and r.host_user_id = (select auth.uid())
        and r.status = 'uploading'
    )
  )
  with check (
    bucket_id = 'gamewave-replays'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.gamewave_recordings r
      where r.storage_path = storage.objects.name
        and r.host_user_id = (select auth.uid())
        and r.status = 'uploading'
    )
  );

drop policy if exists gamewave_replays_select_owned_ready on storage.objects;
create policy gamewave_replays_select_owned_ready
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'gamewave-replays'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.gamewave_recordings r
      where r.storage_path = storage.objects.name
        and r.host_user_id = (select auth.uid())
        and r.status = 'ready'
    )
  );

drop policy if exists gamewave_replays_delete_owned on storage.objects;
create policy gamewave_replays_delete_owned
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'gamewave-replays'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

comment on table public.gamewave_recordings is
  'Private host-owned GameWave replays. Files are uploaded by the authenticated client into the private gamewave-replays bucket; no public URLs or LIVE-room recording entitlement is used.';
comment on column public.gamewave_recordings.storage_path is
  'Private bucket path in the immutable host_user_id/recording_id.webm-or-mp4 format.';
comment on column public.gamewave_recordings.status is
  'uploading permits only the owner to write their object; ready permits owner-only signed playback; failed records a safe interrupted upload; deleting is reserved for cleanup.';

commit;
