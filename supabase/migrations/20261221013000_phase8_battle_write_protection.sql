-- Phase 8 security follow-up: clients must never mutate battle scores or audit ledgers.
revoke insert, update, delete, truncate, references, trigger
on table public.live_battles, public.live_battle_participants,
 public.live_battle_invitations, public.live_battle_score_events,
 public.live_battle_event_log, public.live_battle_powerup_uses,
 public.live_battle_results, public.live_battle_powerups
from public, anon, authenticated;

-- Preserve the read paths used by LIVE rooms and the battle UI.
grant select on public.live_battles, public.live_battle_participants to anon, authenticated;
grant select on public.live_battle_invitations, public.live_battle_score_events,
 public.live_battle_event_log, public.live_battle_powerup_uses,
 public.live_battle_results, public.live_battle_powerups to authenticated;
