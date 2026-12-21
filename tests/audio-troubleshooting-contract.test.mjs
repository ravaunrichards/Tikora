import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('../scripts/troubleshoot-audio-system.mjs', import.meta.url), 'utf8')
test('Phase 18 inventories all asset and version rows, including missing links', () => {
  assert.ok(source.includes("['assets', 'audio_assets', '*']"))
  assert.ok(source.includes("['versions', 'audio_asset_versions', '*']"))
  assert.ok(source.includes('asset_has_no_version_record'))
  assert.ok(source.includes('version_has_no_asset_record'))
})
test('Phase 18 checks licence, attribution, malware attestation, category and storage references', () => {
  for (const token of ['licence_record_missing','commercial_redistribution_licence_not_verified','required_attribution_missing','clean_malware_scan_for_current_digest_missing','asset_has_no_category_link','storage_reference_invalid','storage_object_download_failed']) assert.ok(source.includes(token), token)
})
test('Phase 18 checks actual downloaded bytes, checksum, metadata and full decoder playback', () => {
  for (const token of ['ffprobe','ffmpeg','-xerror','sha256','file_size_bytes','duration_ms','sample_rate_hz','channels']) assert.ok(source.includes(token), token)
  assert.ok(source.includes("db.storage.from(BUCKET).download"))
})
test('duplicates are reported without deleting or merging records', () => {
  assert.ok(source.includes('duplicate_sha256_versions_review_required'))
  assert.ok(source.includes('duplicate_version_sha256'))
  assert.ok(source.includes('duplicate_asset_sha256'))
  assert.doesNotMatch(source, /\.delete\(/)
})
test('repair mode only quarantines a broken active current version and uses a compare condition', () => {
  assert.ok(source.includes("process.argv.includes('--repair')"))
  assert.ok(source.includes(".eq('current_version_id', version.id)"))
  assert.ok(source.includes("availability_status: 'unavailable'"))
  assert.doesNotMatch(source, /storage\.from\(BUCKET\)\.remove/)
})
test('unacquired versions are blocked rather than falsely marked as corrupt', () => {
  assert.ok(source.includes("issues.includes('version_not_acquired') ? 'blocked' : issues.length ? 'failed' : 'passed'"))
  assert.ok(source.includes("issue === 'version_not_acquired' ? 'blocked' : 'failed'"))
})
test('report discloses device and unreferenced-object limitations', () => {
  assert.ok(source.includes('Storage objects without any database reference'))
  assert.ok(source.includes('LiveKit track playback'))
})
