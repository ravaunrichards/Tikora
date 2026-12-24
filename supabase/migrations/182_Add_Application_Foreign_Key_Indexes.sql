-- Add covering indexes for application-owned foreign keys identified by the
-- Supabase performance advisor. Keep this migration additive and idempotent.
-- Supabase-managed auth/storage foreign keys are intentionally excluded.

create index if not exists idx_admin_direct_gift_events_gift_id
  on public.admin_direct_gift_events (gift_id);

create index if not exists idx_audio_asset_attributions_version_id
  on public.audio_asset_attributions (version_id);

create index if not exists idx_audio_asset_category_links_category_id
  on public.audio_asset_category_links (category_id);

create index if not exists idx_audio_asset_download_events_version_id
  on public.audio_asset_download_events (version_id);

create index if not exists idx_audio_asset_installations_health_checked_by
  on public.audio_asset_installations (health_checked_by);

create index if not exists idx_audio_asset_installations_installed_by
  on public.audio_asset_installations (installed_by);

create index if not exists idx_audio_asset_installations_version_id
  on public.audio_asset_installations (version_id);

create index if not exists idx_audio_asset_integrity_checks_checked_by
  on public.audio_asset_integrity_checks (checked_by);

create index if not exists idx_audio_asset_licences_reviewed_by
  on public.audio_asset_licences (reviewed_by);

create index if not exists idx_audio_asset_licences_version_id
  on public.audio_asset_licences (version_id);

create index if not exists idx_audio_asset_preferences_asset_id
  on public.audio_asset_preferences (asset_id);

create index if not exists idx_audio_asset_preferences_category
  on public.audio_asset_preferences (category);

create index if not exists idx_audio_asset_upload_sessions_created_by
  on public.audio_asset_upload_sessions (created_by);

create index if not exists idx_audio_asset_versions_created_by
  on public.audio_asset_versions (created_by);

create index if not exists idx_audio_asset_versions_parent_version_id
  on public.audio_asset_versions (parent_version_id);

create index if not exists idx_audio_assets_current_version_id_id
  on public.audio_assets (current_version_id, id);

create index if not exists idx_live_reward_drops_creator_id
  on public.live_reward_drops (creator_id);

create index if not exists idx_live_reward_entries_user_id
  on public.live_reward_entries (user_id);

create index if not exists idx_payment_merchant_settings_updated_by
  on public.payment_merchant_settings (updated_by);

create index if not exists idx_short_drama_episodes_creator_id
  on public.short_drama_episodes (creator_id);

create index if not exists idx_tikora_live_diagnostic_events_actor_id
  on public.tikora_live_diagnostic_events (actor_id);

create index if not exists idx_tikora_live_diagnostic_events_room_id
  on public.tikora_live_diagnostic_events (room_id);

create index if not exists idx_tikora_system_diagnostic_runs_initiated_by
  on public.tikora_system_diagnostic_runs (initiated_by);

create index if not exists idx_tikora_system_incidents_last_run_id
  on public.tikora_system_incidents (last_run_id);

create index if not exists idx_tikora_system_repair_events_actor_id
  on public.tikora_system_repair_events (actor_id);

create index if not exists idx_tikora_system_repair_plans_approved_by
  on public.tikora_system_repair_plans (approved_by);

create index if not exists idx_tikora_system_repair_plans_proposed_by
  on public.tikora_system_repair_plans (proposed_by);

create index if not exists idx_tikora_system_repair_plans_run_id
  on public.tikora_system_repair_plans (run_id);
