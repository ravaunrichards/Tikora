import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const migrationDirectory = fileURLToPath(new URL('../supabase/migrations/', import.meta.url))
const files = readdirSync(migrationDirectory)
  .filter((file) => file.endsWith('.sql'))
  .sort()

assert.ok(files.length > 0, 'No Supabase SQL migrations were found')

const versions = files.map((file) => {
  const match = /^(\d{14})_[a-z0-9][a-z0-9_-]*\.sql$/i.exec(file)
  assert.ok(match, `Migration "${file}" must start with a 14-digit Supabase version and a descriptive name`)
  return match[1]
})

const uniqueVersions = new Set(versions)
assert.equal(
  uniqueVersions.size,
  versions.length,
  'Supabase migration versions must be unique; duplicate version prefixes were found',
)

for (let index = 1; index < versions.length; index += 1) {
  assert.ok(
    versions[index] > versions[index - 1],
    `Migration versions must be strictly increasing: ${files[index - 1]} then ${files[index]}`,
  )
}

console.log(`Verified ${files.length} Supabase migrations: all filenames are valid, versions are unique, and ordering is strictly increasing.`)
