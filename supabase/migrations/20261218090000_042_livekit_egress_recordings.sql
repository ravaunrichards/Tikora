-- Use a dedicated private bucket for large replay files. The existing tikora-media
-- bucket is intentionally capped at 25 MB for ordinary user uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tikora-replays', 'tikora-replays', false, 1073741824, array['video/mp4'])
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Add provider lifecycle metadata to the existing creator-owned recording archive.
-- The existing live_recordings table and its RLS policies remain the source of truth.
alter table public.live_rooms
  add column if not exists recording_active boolean not null default false;

alter table public.live_recordings
  add column if not exists egress_id text,
  add column if not exists ended_at timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists file_size_bytes bigint,
  add column if not exists error_message text;

create unique index if not exists live_recordings_one_processing_per_room_uidx
  on public.live_recordings (room_id)
  where status = 'processing' and room_id is not null;

create unique index if not exists live_recordings_egress_id_uidx
  on public.live_recordings (egress_id)
  where egress_id is not null;

create index if not exists live_recordings_host_created_idx
  on public.live_recordings (host_id, created_at desc);

create index if not exists live_recordings_room_status_idx
  on public.live_recordings (room_id, status);

alter table public.live_recordings
  add constraint live_recordings_file_size_nonnegative
  check (file_size_bytes is null or file_size_bytes >= 0);

alter table public.live_recordings
  add constraint live_recordings_error_message_length
  check (error_message is null or char_length(error_message) <= 1000);
