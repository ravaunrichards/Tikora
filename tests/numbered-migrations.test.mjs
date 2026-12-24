import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVerifiedMigrationSet } from '../scripts/migration-manifest.mjs'

let verifiedMigrationSet
try {
  verifiedMigrationSet = await loadVerifiedMigrationSet()
} catch (error) {
  console.error('[migration-manifest] verification failed:', error?.stack ?? error)
  throw error
}
const { manifest, entries, duplicateCount } = verifiedMigrationSet

test('Tikora migrations use clean continuous numbered filenames', () => {
  assert.equal(manifest.project, 'Tikora')
  assert.ok(entries.length >= 182)
  assert.equal(entries[0].file, '001_Tikora_Core.sql')
  assert.equal(entries.at(-1).sequence, entries.length)
  for (let index = 0; index < entries.length; index += 1) {
    assert.equal(entries[index].sequence, index + 1)
    assert.match(entries[index].file, /^\d{3}_[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)*\.sql$/)
  }
})

test('all migration files have unique versions, filenames and SQL contents', () => {
  assert.equal(new Set(entries.map((entry) => entry.version)).size, entries.length)
  assert.equal(new Set(entries.map((entry) => entry.file)).size, entries.length)
  assert.equal(new Set(entries.map((entry) => entry.gitBlobSha1)).size, entries.length)
})

test('historical duplicate SQL versions are explicit no-op markers with provenance', () => {
  assert.equal(duplicateCount, 12)
  for (const entry of entries.filter((item) => item.historicalDuplicateOfSequence !== undefined)) {
    assert.ok(entry.historicalDuplicateOfSequence < entry.sequence)
    assert.match(entry.originalSqlBlobSha1, /^[a-f0-9]{40}$/)
  }
})
