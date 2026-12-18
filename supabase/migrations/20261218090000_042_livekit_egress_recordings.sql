-- Add provider lifecycle metadata to the existing creator-owned recording archive.
-- The existing live_recordings table and its RLS policies remain the source of truth.
alter table public.live_recordings
  add column if not exists egress_id text,
  add column if not exists ended_at timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists file_size_bytes bigint,
  add column if not exists error_message text;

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
