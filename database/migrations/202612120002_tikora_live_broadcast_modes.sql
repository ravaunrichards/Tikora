-- TIKORA supports three distinct LIVE broadcast modes.
-- Apply only to the dedicated TIKORA Supabase project.

alter table public.live_sessions
  add column if not exists broadcast_mode text not null default 'video_audio',
  add column if not exists game_title text,
  add column if not exists game_category text,
  add column if not exists stream_source text not null default 'device',
  add column if not exists camera_overlay_enabled boolean not null default true,
  add column if not exists audio_only_visual text not null default 'cover',
  add column if not exists mode_metadata jsonb not null default '{}'::jsonb;

alter table public.live_sessions
  drop constraint if exists live_sessions_broadcast_mode_check;
alter table public.live_sessions
  add constraint live_sessions_broadcast_mode_check
  check (broadcast_mode in ('video_audio', 'audio_only', 'gaming'));

alter table public.live_sessions
  drop constraint if exists live_sessions_stream_source_check;
alter table public.live_sessions
  add constraint live_sessions_stream_source_check
  check (stream_source in ('device', 'screen_share', 'rtmp_ingress', 'whip_ingress'));

alter table public.live_sessions
  drop constraint if exists live_sessions_audio_only_visual_check;
alter table public.live_sessions
  add constraint live_sessions_audio_only_visual_check
  check (audio_only_visual in ('cover', 'avatar', 'waveform'));

alter table public.live_sessions
  drop constraint if exists live_sessions_gaming_metadata_check;
alter table public.live_sessions
  add constraint live_sessions_gaming_metadata_check
  check (
    broadcast_mode <> 'gaming'
    or (game_title is not null and char_length(game_title) between 1 and 100)
  );

create index if not exists live_sessions_mode_discovery_idx
  on public.live_sessions (broadcast_mode, status, started_at desc)
  where status = 'live';

comment on column public.live_sessions.broadcast_mode is
  'video_audio, audio_only, or gaming. The selected mode drives client capture and publishing policy.';
comment on column public.live_sessions.stream_source is
  'device camera/mic, native screen share, RTMP ingress, or WHIP ingress.';
comment on column public.live_sessions.mode_metadata is
  'Non-secret mode settings only. Never store stream keys, provider credentials, or access tokens here.';
