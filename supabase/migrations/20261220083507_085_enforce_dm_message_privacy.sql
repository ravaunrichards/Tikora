-- Enforce each recipient's direct-message privacy preference at the database boundary.
-- The helper is private because it must read another user's preference without
-- exposing the preference row itself through the Data API.

begin;

create or replace function private.can_send_tikora_direct_message(
  p_sender_id uuid,
  p_recipient_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    (select auth.uid()) is not null
    and p_sender_id = (select auth.uid())
    and p_recipient_id is not null
    and p_recipient_id <> p_sender_id
    and not public.is_tikora_user_blocked(p_recipient_id)
    and exists (
      select 1
      from public.profiles p
      where p.id = p_recipient_id
    )
    and case coalesce(
      (
        select ap.direct_message_policy
        from public.account_preferences ap
        where ap.user_id = p_recipient_id
      ),
      'Followers'
    )
      when 'Everyone' then true
      when 'Followers' then exists (
        select 1
        from public.follows f
        where f.follower_id = p_sender_id
          and f.followed_id = p_recipient_id
      )
      when 'No one' then false
      else false
    end;
$$;

revoke all on function private.can_send_tikora_direct_message(uuid, uuid)
  from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.can_send_tikora_direct_message(uuid, uuid)
  to authenticated;

comment on function private.can_send_tikora_direct_message(uuid, uuid) is
  'Private RLS helper: enforces recipient Everyone, Followers, or No one direct-message policy for the authenticated sender. Missing preferences default to Followers.';

drop policy if exists "users send direct messages as themselves" on public.dm_messages;
create policy "users send direct messages as themselves"
  on public.dm_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.can_send_tikora_direct_message(sender_id, recipient_id)
  );

commit;
