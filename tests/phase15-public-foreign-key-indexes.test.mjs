import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261223180000_phase15_public_foreign_key_indexes.sql', import.meta.url), 'utf8')

test('Phase 15 indexes every public foreign key reported by the live advisor', () => {
  const expected = [
    'admin_direct_gift_events_gift_id_fk',
    'audio_asset_attributions_version_id_fk',
    'audio_asset_category_links_category_id_fk',
    'audio_asset_download_events_version_id_fk',
    'audio_asset_installations_health_checked_by_fk',
    'audio_asset_installations_installed_by_fk',
    'audio_asset_installations_version_id_fk',
    'audio_asset_integrity_checks_checked_by_fk',
    'audio_asset_licences_reviewed_by_fk',
    'audio_asset_licences_version_id_fk',
    'audio_asset_preferences_asset_id_fk',
    'audio_asset_preferences_category_fk',
    'audio_asset_upload_sessions_created_by_fk',
    'audio_asset_versions_created_by_fk',
    'audio_asset_versions_parent_version_id_fk',
    'audio_assets_current_version_id_id_fk',
    'live_reward_drops_creator_id_fk',
    'live_reward_entries_user_id_fk',
    'payment_merchant_settings_updated_by_fk',
    'short_drama_episodes_creator_id_fk',
    'tikora_live_diagnostic_events_actor_id_fk',
    'tikora_live_diagnostic_events_room_id_fk',
    'tikora_system_diagnostic_runs_initiated_by_fk',
    'tikora_system_incidents_last_run_id_fk',
    'tikora_system_repair_events_actor_id_fk',
    'tikora_system_repair_plans_approved_by_fk',
    'tikora_system_repair_plans_proposed_by_fk',
    'tikora_system_repair_plans_run_id_fk',
  ]
  for (const index of expected) assert.match(migration, new RegExp('create index if not exists idx_' + index))
  assert.match(migration, /public foreign keys still lack a covering index/)
  assert.doesNotMatch(migration, /drop index/i)
})
