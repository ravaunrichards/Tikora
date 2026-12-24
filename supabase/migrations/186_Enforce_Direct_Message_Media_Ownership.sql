-- Tikora migration 186: bind direct-message media paths to the authenticated sender.
-- This closes the path-reference gap where a sender could otherwise attach another
-- account's private storage object by guessing or reusing its path.
begin;

drop policy if exists "users send direct messages as themselves" on public.dm_messages;
create policy "users send direct messages as themselves"
  on public.dm_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.can_send_tikora_direct_message(sender_id, recipient_id)
    and (
      media_path is null
      or (
        (storage.foldername(media_path))[1] = 'messages'
        and (storage.foldername(media_path))[2] = (select auth.uid())::text
      )
    )
    and (media_type is null or media_path is not null)
  );

comment on policy "users send direct messages as themselves" on public.dm_messages is
  'Enforces recipient privacy, block rules, authenticated sender identity and sender-owned private message media paths.';

commit;
