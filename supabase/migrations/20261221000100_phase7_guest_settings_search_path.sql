-- Harden the Phase 7 Multi-Guest settings SECURITY DEFINER function search path.
-- The original Phase 7 migration is also kept corrected for fresh database replays.
alter function public.set_tikora_multi_guest_settings(uuid, boolean, integer)
  set search_path = '';
