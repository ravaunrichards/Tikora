import assert from 'node:assert/strict'
import { loadVerifiedMigrationSet } from './migration-manifest.mjs'

const { manifest, entries } = await loadVerifiedMigrationSet()
assert.equal(manifest.formatVersion, 1, 'Unsupported migration manifest format')
assert.ok(entries.length > 0, 'No Supabase migrations were found')
assert.equal(new Set(entries.map((entry) => entry.version)).size, entries.length, 'Supabase migration versions must be unique')
assert.equal(new Set(entries.map((entry) => entry.file)).size, entries.length, 'Migration filenames must be unique')
assert.equal(new Set(entries.map((entry) => entry.gitBlobSha1)).size, entries.length, 'Duplicate SQL contents are not allowed; repeated historical SQL must be represented by a documented no-op marker')

for (let index = 0; index < entries.length; index += 1) {
  const entry = entries[index]
  const expectedSequence = String(index + 1).padStart(3, '0')
  const match = /^(\d{14})_(\d{3})_([A-Z][A-Za-z0-9]*(?:_[A-Z][A-Za-z0-9]*)*)\.sql$/.exec(entry.file)
  assert.equal(entry.sequence, index + 1, 'Expected migration sequence ' + expectedSequence + ', received ' + entry.file)
  assert.ok(match, 'Migration must use native timestamp + preserved sequence filename: ' + entry.file)
  assert.equal(match[1], entry.version, 'Filename version must match the manifest for ' + entry.file)
  assert.equal(match[2], expectedSequence, 'Filename must retain the continuous sequence number for ' + entry.file)
  if (index > 0) assert.ok(entry.version > entries[index - 1].version, 'Supabase timestamp versions must increase at ' + entry.file)
  if (entry.historicalDuplicateOfSequence !== undefined) {
    assert.ok(entry.historicalDuplicateOfSequence < entry.sequence, 'Historical duplicate marker ' + entry.file + ' must point backwards')
    assert.match(entry.originalSqlBlobSha1 ?? '', /^[a-f0-9]{40}$/, 'Historical duplicate marker ' + entry.file + ' must preserve its original source blob hash')
  }
}

const duplicates = entries.filter((entry) => entry.historicalDuplicateOfSequence !== undefined)
console.log('Verified ' + entries.length + ' native Supabase migrations, retained sequence 001-' + String(entries.length).padStart(3, '0') + ', exact manifest versions, unique SQL files, ' + duplicates.length + ' documented historical no-op duplicates, and valid source hashes.')
