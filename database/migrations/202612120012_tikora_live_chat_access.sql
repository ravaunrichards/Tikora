-- TIKORA LIVE chat access for public, follower-only and active participants.
-- Messages remain bound to the LIVE session and authenticated sender.

-- Followers can discover and read follower-only LIVE session metadata.
drop policy if exists "TIKORA followers can read follower LIVE sessions" on public.live_sessions;
create policy "TIKORA followers can read follower LIVE sessions"
  on public.live_sessions for select to authenticated
  using (
    status = 'live'
    and visibility = 'followers'
    and exists (
      select 1 from public.follows f
      where f.follower_id = (select auth.uid())
        and f.following_id = live_sessions.host_user_id
    )
    and not private.tikora_accounts_block_each_other(live_sessions.host_user_id)
  );


drop policy if exists "Live chat is readable for public sessions" on public.live_chat_messages;
create policy "TIKORA authorized viewers read LIVE chat"
  on public.live_chat_messages for select to anon, authenticated
  using (
    exists (
      select 1 from public.live_sessions s
      where s.id = live_chat_messages.session_id
        and s.status = 'live'
        and (
          s.visibility = 'public'
          or s.host_user_id = (select auth.uid())
          or private.tikora_is_active_live_participant(s.id)
          or (
            s.visibility = 'followers'
            and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid())
                and f.following_id = s.host_user_id
            )
          )
        )
        and (
          auth.uid() is null
          or not private.tikora_accounts_block_each_other(s.host_user_id)
        )
    )
  );

drop policy if exists "Users can send chat to public live sessions" on public.live_chat_messages;
create policy "TIKORA authorized participants send LIVE chat"
  on public.live_chat_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and message_type = 'text'
    and is_pinned = false
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.account_status = 'active'
    )
    and exists (
      select 1 from public.live_sessions s
      where s.id = live_chat_messages.session_id
        and s.status = 'live'
        and (
          s.visibility = 'public'
          or s.host_user_id = (select auth.uid())
          or private.tikora_is_active_live_participant(s.id)
          or (
            s.visibility = 'followers'
            and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid())
                and f.following_id = s.host_user_id
            )
          )
        )
        and not private.tikora_accounts_block_each_other(s.host_user_id)
    )
  );

-- Supabase Realtime delivers new messages to authorized viewers.
do $tikora_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.live_chat_messages;
    exception when duplicate_object then
      null;
    end;
  end if;
end;
$tikora_realtime$;
