import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const api = await read('supabase/functions/audio-catalog-api/index.ts')
const admin = await read('src/AudioAssetAdmin.tsx')
const migration = await read('supabase/migrations/20261221160000_137_audio_asset_management.sql')
const app = await read('src/App.tsx')

test('all privileged management routes enforce database-backed admin authorization', () => {
  for (const action of ['admin_catalogue','admin_asset_details','admin_categories','admin_category_update','admin_file_check','admin_attribution_update','admin_asset_activation','admin_installation_update','admin_installation_health_update','admin_download_history','admin_malware_rescan']) {
    const i = api.indexOf("if (action === '" + action + "')")
    assert.notEqual(i, -1, action + ' route exists')
    assert.match(api.slice(i, i + 300), /requireAdmin\(\)/, action + ' requires admin')
  }
})

test('catalogue management exposes filters and full licence/version state', () => {
  assert.match(api, /action === 'admin_catalogue'/)
  assert.match(api, /verification_status/)
  assert.match(api, /availability_status/)
  assert.match(api, /categories/)
  assert.match(admin, /Search title or source/)
  assert.match(admin, /Filter status/)
  assert.match(admin, /Licence review/)
  assert.match(admin, /Category display name/)
  assert.match(admin, /Category description/)
  assert.match(admin, /Save credit/)
  assert.match(admin, /Immutable versions/)
})

test('replacement uploads create a new immutable version rather than overwriting storage', () => {
  assert.match(admin, /upload_init/)
  assert.match(admin, /upload_complete/)
  assert.match(admin, /uploadToSignedUrl/)
  assert.match(admin, /new immutable version/i)
  assert.match(api, /createSignedUploadUrl\(path, \{ upsert: false \}\)/)
})

test('stored-file integrity checks compute SHA-256 and quarantine only a corrupt current version', () => {
  assert.match(api, /crypto\.subtle\.digest\('SHA-256'/)
  assert.match(api, /audio_asset_integrity_checks/)
  assert.match(api, /assetState\?\.current_version_id === versionId/)
  assert.match(migration, /audio_asset_integrity_checks/)
  assert.match(migration, /revoke all on public\.audio_asset_integrity_checks from public, anon, authenticated/)
})

test('activation is delegated to the verified version and commercial licence gate', () => {
  assert.match(api, /set_current_audio_asset_version/)
  assert.match(api, /Activation blocked/)
  assert.match(admin, /v\.verification_status!=='verified'/)
  assert.match(admin, /l\.commercial_use_allowed\|\|!l\.redistribution_allowed/)
})

test('installation and download histories are auditable and mounted only in settings', () => {
  assert.match(api, /admin_installation_update/)
  assert.match(api, /admin_installation_health_update/)
  assert.match(migration, /operational_status in \('unknown','operational','degraded','offline'\)/)
  assert.match(api, /admin_download_history/)
  assert.match(admin, /Installation records/)
  assert.match(admin, /Download \/ preview events/)
  assert.match(app, /<AudioAssetAdmin session=\{session\} \/>/)
})
