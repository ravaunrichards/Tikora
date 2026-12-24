-- Tikora migration 185: preserve the verified MIME type for direct-message media.
-- Existing message paths remain valid; nullable values support legacy attachments.
begin;

alter table public.dm_messages
  add column if not exists media_type text;

do $media_type_constraint$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.dm_messages'::regclass
      and conname = 'dm_messages_media_type_supported'
  ) then
    alter table public.dm_messages
      add constraint dm_messages_media_type_supported
      check (
        media_type is null
        or media_type in (
          'image/jpeg', 'image/png', 'image/webp', 'image/gif',
          'video/mp4', 'video/webm',
          'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a',
          'audio/aac', 'audio/x-aac', 'audio/wav', 'audio/x-wav', 'audio/wave',
          'audio/ogg', 'audio/webm'
        )
      );
  end if;
end;
$media_type_constraint$;

comment on column public.dm_messages.media_type is
  'Verified MIME type for a private direct-message attachment; nullable for legacy message media.';

commit;
