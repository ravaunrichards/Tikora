-- Production hardening after initial full Supabase provisioning.
-- Retire the old starter gift list: migration 013 is the canonical 1,687-item catalogue.
update public.gifts
set active = false
where id in (
  'thumbs-up', 'fire', 'rose', 'love', 'happy-day', 'fancy-pearl',
  'first-place', 'lets-ride', 'gold-gummy', 'elite-status',
  'ice-diamond', 'pure-royalty'
);

-- Trigger-only and internal helper functions must not be callable as PostgREST RPCs.
revoke all on function public.add_tikora_room_host() from public, anon, authenticated;
revoke all on function public.create_tikora_activity_notification() from public, anon, authenticated;
revoke all on function public.handle_new_tikora_user() from public, anon, authenticated;
revoke all on function public.notify_tikora_fan_club_activity() from public, anon, authenticated;
revoke all on function public.sync_tikora_battle_participant_team() from public, anon, authenticated;
revoke all on function public.update_tikora_goals_and_battles_from_gift() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

-- The account-status helper is called directly by public/authenticated moderation RLS policies.
-- Its boolean-only implementation uses an empty search_path and row_security=off.
grant execute on function public.is_tikora_account_active(uuid) to anon, authenticated;

-- This room-membership helper is only called internally by the security-definer room-access function.
revoke all on function public.is_tikora_live_room_member(uuid) from public, anon, authenticated;

-- Battle lifecycle is authenticated-host functionality, never an anonymous RPC.
revoke all on function public.start_tikora_live_battle(uuid) from public, anon;
grant execute on function public.start_tikora_live_battle(uuid) to authenticated;
revoke all on function public.end_tikora_live_battle(uuid) from public, anon;
grant execute on function public.end_tikora_live_battle(uuid) to authenticated;
