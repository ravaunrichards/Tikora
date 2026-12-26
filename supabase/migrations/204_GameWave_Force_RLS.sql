-- TIKORA global migration 204: enforce GameWave row-level security.
-- These feature tables remain in the shared TIKORA project. Force RLS so
-- table owners cannot accidentally bypass policies during ordinary access.
ALTER TABLE public.gamewave_audit_events FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_broadcast_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_input_rate_limits FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_invites FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_room_bans FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_room_members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_room_reports FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_rooms FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.gamewave_state_snapshots FORCE ROW LEVEL SECURITY;
