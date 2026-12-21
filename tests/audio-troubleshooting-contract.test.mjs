import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('../scripts/troubleshoot-audio-system.mjs', import.meta.url), 'utf8')
test('Phase 18 inspects orphan assets and all immutable versions, not only acquired versions', () => {
  assert.match(source, /from\\('audio_assets'\\)\\.select\\('\\*'\\)/)
  assert.match(source, /from\\('audio_asset_versions'\\)\\.select\\('\\*'\\)/)
  assert.match(source, /asset_has_no_version_record/)
  assert.match(source, /version_has_no_asset_record/)
})
test('Phase 18 checks licence, attribution, malware attestation, category and storage references', () => {
  for (const token of ['licence_record_missing','commercial_redistribution_licence_not_verified','required_attribution_missing','clean_malware_scan_for_current_digest_missing','asset_has_no_category_link','storage_reference_invalid','storage_object_download_failed']) assert.ok(source.includes(token), token)
})
test('Phase 18 checks actual downloaded bytes, checksum, metadata and full decoder playback', () => {
  for (const token of ['ffprobe','ffmpeg','-xerror','sha256','file_size_bytes','duration_ms','sample_rate_hz','channels']) assert.ok(source.includes(token), token)
  assert.match(source, /db\\.storage\\.from\\(BUCKET\\)\\.download/)
})
test('duplicates are reported without deleting or merging records', () => {
  assert.match(source, /duplicate_sha256_versions_review_required/)
  assert.match(source, /duplicate_sha256/)
  assert.doesNotMatch(source, /\\.delete\\(/)
})
test('repair mode only quarantines a broken active current version and uses a compare condition', () => {
  assert.match(source, /process\\.argv\\.includes\\('--repair'\\)/)
  assert.match(source, /\\.eq\\('current_version_id', version\\.id\\)/)
  assert.match(source, /availability_status: 'unavailable'/)
  assert.doesNotMatch(source, /storage\\.from\\(BUCKET\\)\\.remove/)
})
test('report distinguishes failed and blocked checks and discloses device and orphan-object limitations', () => {
  assert.match(source, /'blocked'/)
  assert.match(source, /Storage objects without any database reference/)
  assert.match(source, /LiveKit track playback/)
})
