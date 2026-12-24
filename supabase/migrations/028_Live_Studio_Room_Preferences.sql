-- Persist and enforce the creator's LIVE Studio room preferences.
-- Video quality is applied by each authorized camera publisher through LiveKit.
-- Replay preference is stored independently; actual egress still requires provider setup.

begin;

alter table public.live_rooms
  add column if not exists video_quality text not null default 'Auto'
    check (video_quality in ('Auto', 'Standard', 'High')),
  add column if not exists comments_enabled boolean not null default true,
  add column if not exists replay_enabled boolean not null default true;

drop policy if exists "authenticated viewers send LIVE chat as themselves" on public.live_chat_messages;
create policy "authenticated viewers send LIVE chat when enabled"
on public.live_chat_messages for insert
with check (
  user_id = auth.uid()
  and public.can_view_tikora_live_room(room_id)
  and exists (
    select 1
    from public.live_rooms r
    where r.id = room_id
      and r.status = 'live'
      and r.comments_enabled = true
  )
);

comment on column public.live_rooms.video_quality is
  'Creator-selected LiveKit camera capture quality: Auto, Standard (720p), or High (1080p).';
comment on column public.live_rooms.comments_enabled is
  'Whether viewers may post LIVE chat messages in this room.';
comment on column public.live_rooms.replay_enabled is
  'Creator replay preference. Recording requires a configured LiveKit Egress and storage pipeline.';

commit;
