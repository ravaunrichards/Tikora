import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVerifiedMigrationSet } from '../scripts/migration-manifest.mjs'

const { manifest, entries, duplicateCount } = await loadVerifiedMigrationSet()

test('Tikora migrations use native Supabase versions and preserve the continuous sequence', () => {
  assert.equal(manifest.project, 'Tikora')
  assert.ok(entries.length >= 182)
  assert.equal(entries[0].file, entries[0].version + '_001_Tikora_Core.sql')
  assert.equal(entries.at(-1).sequence, entries.length)
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]
    const expectedSequence = String(index + 1).padStart(3, '0')
    const match = /^(\d{14})_(\d{3})_[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)*\.sql$/.exec(entry.file)
    assert.equal(entry.sequence, index + 1)
    assert.ok(match, 'Invalid native Supabase migration filename: ' + entry.file)
    assert.equal(match[1], entry.version)
    assert.equal(match[2], expectedSequence)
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
