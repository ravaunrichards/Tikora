-- Explicit client grants for LIVE surfaces.
-- RLS policies remain the row-level authorization boundary; these grants expose
-- only read and narrowly scoped chat/report insert operations.

revoke all on public.live_sessions from anon, authenticated;
grant select on public.live_sessions to anon, authenticated;

revoke all on public.live_participants from anon, authenticated;
grant select on public.live_participants to authenticated;

revoke all on public.live_chat_messages from anon, authenticated;
grant select on public.live_chat_messages to anon, authenticated;
grant insert (session_id, user_id, body) on public.live_chat_messages to authenticated;

revoke all on public.live_gifts from anon, authenticated;
grant select on public.live_gifts to anon, authenticated;

revoke all on public.live_battles from anon, authenticated;
grant select on public.live_battles to anon, authenticated;

revoke all on public.live_reports from anon, authenticated;
grant insert (session_id, reporter_user_id, reported_user_id, category, details)
  on public.live_reports to authenticated;

revoke insert, update, delete on public.live_cohost_invitations from anon, authenticated;
grant select on public.live_cohost_invitations to authenticated;

drop policy if exists "TIKORA reporters read own LIVE reports" on public.live_reports;
create policy "TIKORA reporters read own LIVE reports"
  on public.live_reports for select to authenticated
  using (reporter_user_id = (select auth.uid()));
