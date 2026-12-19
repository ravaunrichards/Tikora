import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const migrationDirectory = fileURLToPath(new URL('../supabase/migrations/', import.meta.url))
const files = readdirSync(migrationDirectory).filter((file) => file.endsWith('.sql')).sort()
const expected = [
  "20261216050804_001_tikora_core.sql",
  "20261216050807_002_live_room_access_hardening.sql",
  "20261216050809_003_creator_studio_and_community.sql",
  "20261216050810_004_social_interactions_and_media.sql",
  "20261216050812_005_activity_notifications_and_profile_media.sql",
  "20261216050815_006_live_battles_and_goals.sql",
  "20261216050817_007_live_chat_and_cohost_formats.sql",
  "20261216050819_008_atomic_cohost_capacity.sql",
  "20261216050821_009_creator_stories.sql",
  "20261216050823_010_live_multi_guest.sql",
  "20261216050914_011_live_gifting_ledger.sql",
  "20261216050926_012_gifter_level_program.sql",
  "20261216050931_013_live_gift_reference_catalogue.sql",
  "20261216050933_014_tikora_feature_countdowns.sql",
  "20261216050939_015_help_centre_support_requests.sql",
  "20261216050942_016_live_guardians_and_viewer_rankings.sql",
  "20261216050944_017_fan_club_persistent_preferences.sql",
  "20261216050959_018_fan_club_community.sql",
  "20261216051003_019_live_participation_hardening.sql",
  "20261216051006_020_daily_creator_rankings_popular_live.sql",
  "20261216051009_021_wallet_topups.sql",
  "20261216051011_022_live_goal_lifecycle_realtime.sql",
  "20261216051013_023_live_viewer_like_goal_progress.sql",
  "20261216051014_024_live_gifting_controls.sql",
  "20261216051025_025_video_gifts_verification_account_lifecycle.sql",
  "20261216051028_026_post_audio_soundtracks.sql",
  "20261216051030_027_live_gifting_access_hardening.sql",
  "20261216051032_028_live_studio_room_preferences.sql",
  "20261216051034_029_inbox_reports.sql",
  "20261216051036_030_direct_calls.sql",
  "20261216051037_031_platform_account_moderation.sql",
  "20261216051132_032_production_catalogue_and_rpc_hardening.sql",
  "20261216051312_033_rls_auth_initplan_optimization.sql",
  "20261216051353_034_normalize_rls_auth_initplans.sql",
  "20261216051453_035_consolidate_rls_policies.sql",
  "20261216061726_enable_story_cleanup_scheduler_extensions.sql",
  "20261216061746_schedule_tikora_expired_story_cleanup.sql",
  "20261216062022_restrict_internal_account_status_helper.sql",
  "20261216062122_harden_pg_net_permissions.sql",
  "20261216062309_store_tikora_public_app_url.sql",
  "20261216063516_add_missing_foreign_key_indexes.sql",
  "20261217231810_041_comment_reactions.sql",
  "20261218071207_tikora_super_admin_access.sql",
  "20261218071500_tikora_admin_centre.sql",
  "20261218074029_036_social_graph_and_profile_appearance.sql",
  "20261218074125_037_account_preferences.sql",
  "20261218074420_038_restore_account_status_rls_helper.sql",
  "20261218193706_042_livekit_egress_recordings.sql",
  "20261218205921_043_wallet_package_management.sql",
  "20261218235000_restore_internal_account_status_helper_permissions.sql",
  "20261218235100_drop_duplicate_live_recordings_host_index.sql",
  "20261219030000_complete_tikora_storage_buckets.sql",
]

assert.deepEqual(files, expected, 'Repository migrations must exactly match the current production migrations plus approved Supabase security and Storage repairs')
for (const file of files) assert.match(file, /^\d{14}_[a-z0-9_-]+\.sql$/i, 'Migration must use a 14-digit Supabase version: ' + file)
console.log('Verified ' + files.length + ' timestamped migrations against the live Tikora migration history.')
