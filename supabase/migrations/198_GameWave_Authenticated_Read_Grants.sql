-- Explicitly expose only the read paths used by the authenticated GameWave client.
-- New Supabase projects no longer grant Data API table access by default.
grant usage on schema public to authenticated;
grant select on public.gamewave_rooms to authenticated;
grant select on public.gamewave_room_members to authenticated;
grant select on public.gamewave_sessions to authenticated;

-- No direct client grants are made for invites, snapshots, or audit events.
-- Their operations remain behind narrowly scoped RPCs or the service-role Edge Function.
