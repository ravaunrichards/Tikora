-- Remove inherited/default anon execution grants from all privileged GameWave RPCs.
-- The project role defaults explicitly granted anon, so revoking PUBLIC alone was insufficient.
revoke all on function public.gamewave_is_room_member(uuid) from public, anon;
revoke all on function public.gamewave_create_room(text,text,text,integer,integer) from public, anon;
revoke all on function public.gamewave_join_public_room(uuid,text) from public, anon;
revoke all on function public.gamewave_create_invite(uuid,text,integer,integer) from public, anon;
revoke all on function public.gamewave_redeem_invite(text) from public, anon;
revoke all on function public.gamewave_start_session(uuid) from public, anon;
revoke all on function public.gamewave_set_session_status(uuid,text) from public, anon;
revoke all on function public.gamewave_update_member_presence(uuid,text) from public, anon;
revoke all on function public.gamewave_leave_room(uuid) from public, anon;
revoke all on function public.gamewave_get_my_active_room() from public, anon;
revoke all on function public.gamewave_write_snapshot(uuid,uuid,bigint,jsonb) from public, anon, authenticated;

grant execute on function public.gamewave_is_room_member(uuid) to authenticated;
grant execute on function public.gamewave_create_room(text,text,text,integer,integer) to authenticated;
grant execute on function public.gamewave_join_public_room(uuid,text) to authenticated;
grant execute on function public.gamewave_create_invite(uuid,text,integer,integer) to authenticated;
grant execute on function public.gamewave_redeem_invite(text) to authenticated;
grant execute on function public.gamewave_start_session(uuid) to authenticated;
grant execute on function public.gamewave_set_session_status(uuid,text) to authenticated;
grant execute on function public.gamewave_update_member_presence(uuid,text) to authenticated;
grant execute on function public.gamewave_leave_room(uuid) to authenticated;
grant execute on function public.gamewave_get_my_active_room() to authenticated;
grant execute on function public.gamewave_write_snapshot(uuid,uuid,bigint,jsonb) to service_role;

-- Avoid per-row auth.uid() evaluation in RLS policies.
drop policy if exists gamewave_profiles_select_self on public.gamewave_profiles;
create policy gamewave_profiles_select_self on public.gamewave_profiles
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists gamewave_profiles_insert_self on public.gamewave_profiles;
create policy gamewave_profiles_insert_self on public.gamewave_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists gamewave_profiles_update_self on public.gamewave_profiles;
create policy gamewave_profiles_update_self on public.gamewave_profiles
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists gamewave_rooms_select_members_or_public on public.gamewave_rooms;
create policy gamewave_rooms_select_members_or_public on public.gamewave_rooms
  for select to authenticated using (
    visibility = 'public'
    or host_user_id = (select auth.uid())
    or public.gamewave_is_room_member(id)
  );
drop policy if exists gamewave_room_members_select_room_members on public.gamewave_room_members;
create policy gamewave_room_members_select_room_members on public.gamewave_room_members
  for select to authenticated using (
    user_id = (select auth.uid())
    or public.gamewave_is_room_member(room_id)
  );

-- Cover remaining foreign-key lookups used by moderation, ownership and audit queries.
create index if not exists gamewave_rooms_host_user_idx on public.gamewave_rooms(host_user_id);
create index if not exists gamewave_sessions_host_user_idx on public.gamewave_sessions(host_user_id);
create index if not exists gamewave_invites_created_by_idx on public.gamewave_invites(created_by);
create index if not exists gamewave_audit_events_room_idx on public.gamewave_audit_events(room_id);
create index if not exists gamewave_audit_events_actor_idx on public.gamewave_audit_events(actor_user_id);
