-- Strip project-level default Data API grants from every GameWave table.
-- Regrant only the authenticated read/write surface required by the browser client.
revoke all on table
  public.gamewave_profiles,
  public.gamewave_rooms,
  public.gamewave_room_members,
  public.gamewave_invites,
  public.gamewave_sessions,
  public.gamewave_state_snapshots,
  public.gamewave_audit_events
from public, anon, authenticated;

grant select, insert, update on public.gamewave_profiles to authenticated;
grant select on public.gamewave_rooms to authenticated;
grant select on public.gamewave_room_members to authenticated;
grant select on public.gamewave_sessions to authenticated;

-- Privileged tables stay inaccessible through the Data API to anon/authenticated.
-- The Edge Function uses service_role, and SECURITY DEFINER RPCs perform controlled writes.
