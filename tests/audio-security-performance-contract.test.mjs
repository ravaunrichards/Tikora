import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const catalog = await read('supabase/functions/audio-catalog-api/index.ts')
const access = await read('supabase/functions/audio-asset-access/index.ts')
const phase3 = await read('supabase/migrations/20261221130000_133_Unified_Real_Audio_Library.sql')
const phase9 = await read('supabase/migrations/20261221145000_135_Audio_Asset_Storage_Integrity.sql')
const migration = await read('supabase/migrations/20261221170000_138_Audio_Security_Performance.sql')
const adminUi = await read('src/AudioAssetAdmin.tsx')

test('audio API accepts bounded JSON only and limits request rates per authenticated user', () => {
  assert.match(catalog, /readJsonBody\(request, 16 \* 1024\)/)
  assert.match(catalog, /request\.body\?\.getReader\(\)/)
  assert.match(catalog, /total > maxBytes/)
  assert.match(catalog, /consume_audio_rate_limit/)
  assert.match(catalog, /status: 429/)
  assert.match(access, /readJsonBody\(request, 4096\)/)
  assert.match(access, /consume_audio_rate_limit/)
  assert.match(access, /Retry-After/)
})

test('upload is administrator-only, size-limited, MIME-checked and signature-checked', () => {
  assert.match(catalog, /action === 'upload_init'[\s\S]{0,120}requireAdmin\(\)/)
  assert.match(catalog, /action === 'upload_complete'[\s\S]{0,120}requireAdmin\(\)/)
  assert.match(catalog, /MAX_UPLOAD_BYTES = 25 \* 1024 \* 1024/)
  assert.match(catalog, /object\.size > MAX_UPLOAD_BYTES/)
  assert.match(catalog, /storedMime/)
  assert.match(catalog, /audioSignatureMatches\(mime, byteView\)/)
  assert.match(catalog, /createSignedUploadUrl\(path, \{ upsert: false \}\)/)
  assert.match(catalog, /created_by: auth\.user\.id/)
  assert.match(catalog, /completed_at/)
})

test('malware scanning fails closed and only clean scan attestations unlock assets', () => {
  assert.match(catalog, /AUDIO_MALWARE_SCAN_URL/)
  assert.match(catalog, /AUDIO_MALWARE_SCAN_TOKEN/)
  assert.match(catalog, /scannerUrl\.protocol !== 'https:'/)
  assert.match(catalog, /AbortSignal\.timeout\(15000\)/)
  assert.match(catalog, /status !== 'clean' && status !== 'infected'/)
  assert.match(catalog, /malwareScan\.status === 'infected'/)
  assert.match(catalog, /audio_asset_malware_scans/)
  assert.match(access, /\.eq\('status', 'clean'\)/)
  assert.match(migration, /status='clean'/)
  assert.match(migration, /blocked until a clean malware scan/)
  assert.match(catalog, /action === 'admin_malware_rescan'/)
  assert.match(catalog, /pre-scan-integrity-check/)
  assert.match(adminUi, /Scan for malware/)
  assert.match(adminUi, /Malware scan history/)
  assert.doesNotMatch(migration, /unique\(version_id\)/)
})

test('private storage, version integrity, licensing and user preference isolation remain enforced', () => {
  assert.match(phase3, /values \([\s\S]{0,100}'tikora-audio'[\s\S]{0,100}false/)
  assert.match(phase3, /users manage own audio preferences/)
  assert.match(phase3, /user_id = \(select auth\.uid\(\)\)/)
  assert.match(phase9, /authenticated users read active licensed audio/)
  assert.match(migration, /set public=false/)
  assert.match(migration, /bucket_id='tikora-audio'/)
  assert.match(migration, /l\.commercial_use_allowed and l\.redistribution_allowed/)
  assert.match(migration, /revoke all on public\.audio_asset_malware_scans from public, anon, authenticated/)
  assert.doesNotMatch(migration, /create policy[^;]+for (insert|update|delete) to authenticated/i)
})

test('private signed delivery is user-authenticated, short-lived and does not expose public object URLs', () => {
  assert.match(access, /auth\.getUser\(\)/)
  assert.match(access, /createSignedUrl\(asset\.storage_path, expiresIn\)/)
  assert.match(access, /Math\.min\(requestedExpiry, 600\)/)
  assert.match(access, /Cache-Control': 'no-store'/)
  assert.doesNotMatch(access, /getPublicUrl\(/)
  assert.doesNotMatch(access, /serviceRoleKey.*createSignedUrl/)
})

test('security telemetry and bounded rate-limit retention structures are present', () => {
  assert.match(migration, /audio_api_rate_limits/)
  assert.match(migration, /consume_audio_rate_limit/)
  assert.match(catalog, /console\.error\('\[audio-catalog-api\] Rate limiter unavailable'/)
  assert.match(access, /console\.error\('\[audio-asset-access\] Rate limiter unavailable'/)
})
