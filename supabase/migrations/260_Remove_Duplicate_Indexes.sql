-- Native Supabase version: 20270102061000
-- Remove only the redundant _fk-named index from each reviewed identical pair.
-- The retained non-_fk index has the same table, access method and key columns.
-- Catalog review confirmed these 28 redundant indexes are valid, non-unique,
-- non-primary and are not backing any unique/primary constraint.
-- No table data, constraints, policies or foreign keys are changed.

DROP INDEX IF EXISTS public."idx_admin_direct_gift_events_gift_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_attributions_version_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_category_links_category_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_download_events_version_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_installations_health_checked_by_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_installations_installed_by_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_installations_version_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_integrity_checks_checked_by_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_licences_reviewed_by_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_licences_version_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_preferences_asset_id_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_preferences_category_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_upload_sessions_created_by_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_versions_created_by_fk";
DROP INDEX IF EXISTS public."idx_audio_asset_versions_parent_version_id_fk";
DROP INDEX IF EXISTS public."idx_audio_assets_current_version_id_id_fk";
DROP INDEX IF EXISTS public."idx_live_reward_drops_creator_id_fk";
DROP INDEX IF EXISTS public."idx_live_reward_entries_user_id_fk";
DROP INDEX IF EXISTS public."idx_payment_merchant_settings_updated_by_fk";
DROP INDEX IF EXISTS public."idx_short_drama_episodes_creator_id_fk";

DROP INDEX IF EXISTS public."idx_tikora_live_diagnostic_events_actor_id_fk";
DROP INDEX IF EXISTS public."idx_tikora_live_diagnostic_events_room_id_fk";
DROP INDEX IF EXISTS public."idx_tikora_system_diagnostic_runs_initiated_by_fk";
DROP INDEX IF EXISTS public."idx_tikora_system_incidents_last_run_id_fk";
DROP INDEX IF EXISTS public."idx_tikora_system_repair_events_actor_id_fk";
DROP INDEX IF EXISTS public."idx_tikora_system_repair_plans_approved_by_fk";
DROP INDEX IF EXISTS public."idx_tikora_system_repair_plans_proposed_by_fk";
DROP INDEX IF EXISTS public."idx_tikora_system_repair_plans_run_id_fk";

-- End of duplicate-index cleanup.
