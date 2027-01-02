import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const manifest = JSON.parse(await readFile('supabase/migration-manifest.json', 'utf8'))
const entry = manifest.entries.find((item) => item.sequence === 260)
assert.ok(entry, 'Migration 260 must be registered in the canonical manifest.')
assert.equal(entry.version, '20270102061000')
assert.equal(entry.file, '260_Remove_Duplicate_Indexes.sql')

const migration = await readFile(`supabase/migrations/${entry.file}`)
const gitBlob = Buffer.concat([Buffer.from(`blob ${migration.length}\0`), migration])
assert.equal(
  createHash('sha1').update(gitBlob).digest('hex'),
  entry.gitBlobSha1,
  'Migration 260 Git blob provenance must match the manifest.',
)

const sql = migration.toString('utf8')
const executableSql = sql.replace(/^\s*--.*$/gm, '')
const drops = [...executableSql.matchAll(/^DROP INDEX IF EXISTS public\."([^"]+)";$/gim)]
assert.equal(drops.length, 28, 'Migration 260 must remove exactly the 28 reviewed duplicate indexes.')
assert.ok(drops.every((match) => match[1].endsWith('_fk')), 'Only the redundant _fk-named copy may be removed.')
assert.doesNotMatch(executableSql, /^\s*(DROP TABLE|DROP COLUMN|ALTER TABLE|DELETE|TRUNCATE)\b/gim)
