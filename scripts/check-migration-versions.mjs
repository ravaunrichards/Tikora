import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const migrationDirectory = fileURLToPath(new URL('../supabase/migrations/', import.meta.url))
const files = readdirSync(migrationDirectory)
  .filter((file) => file.endsWith('.sql'))
  .sort()

assert.ok(files.length > 0, 'No Supabase SQL migrations were found')

const migrations = files.map((file) => {
  const match = /^(\d{14})_(\d{3})_([a-z0-9][a-z0-9_-]*)\.sql$/i.exec(file)
  assert.ok(
    match,
    `Migration "${file}" must use a 14-digit Supabase version followed by a three-digit sequence and description`,
  )
  return { version: match[1], sequence: Number(match[2]) }
})

const uniqueVersions = new Set(migrations.map(({ version }) => version))
assert.equal(
  uniqueVersions.size,
  migrations.length,
  'Supabase migration versions must be unique; duplicate version prefixes were found',
)

for (let index = 0; index < migrations.length; index += 1) {
  const expected = index + 1
  assert.equal(
    migrations[index].sequence,
    expected,
    `Migration sequence must be continuous: expected ${String(expected).padStart(3, '0')} at position ${expected}, received ${String(migrations[index].sequence).padStart(3, '0')}`,
  )
  if (index > 0) {
    assert.ok(
      migrations[index].version > migrations[index - 1].version,
      `Supabase migration versions must be strictly increasing at ${files[index]}`,
    )
  }
}

console.log(`Verified ${files.length} Supabase migrations: timestamps are valid, versions are unique and ordered, and 001-${String(files.length).padStart(3, '0')} numbering is continuous.`)
