import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const manifest = JSON.parse(await readFile('supabase/migration-manifest.json', 'utf8'))
const entry = manifest.entries.find((item) => item.sequence === 259)
assert.ok(entry, 'Migration 259 must be registered in the canonical manifest.')
assert.equal(entry.version, '20270102060000')
assert.equal(entry.file, '259_Optimize_RLS_Auth_Initialization.sql')

const migration = await readFile(`supabase/migrations/${entry.file}`)
const gitBlob = Buffer.concat([Buffer.from(`blob ${migration.length}\0`), migration])
assert.equal(
  createHash('sha1').update(gitBlob).digest('hex'),
  entry.gitBlobSha1,
  'Migration 259 Git blob provenance must match the manifest.',
)

const sql = migration.toString('utf8')
const executableSql = sql.replace(/^\s*--.*$/gm, '')
const policyChanges = executableSql.match(/ALTER POLICY\s+/gi) ?? []
assert.equal(policyChanges.length, 20, 'Migration 259 must optimize exactly the 20 reviewed RLS policies.')

const withoutScalarAuth = executableSql.replace(/\(\s*select\s+auth\.uid\(\)\s*\)/gi, '')
assert.doesNotMatch(
  withoutScalarAuth,
  /auth\.uid\(\)/i,
  'Every auth.uid() reference changed by this migration must use scalar SELECT evaluation.',
)
assert.match(sql, /Native Supabase version: 20270102060000/)
assert.ok(sql.includes("to_regclass('public.marketplace_buyer_addresses')"), 'The legacy production-only address table must be handled conditionally on clean installs.')
assert.doesNotMatch(executableSql, /^\s*(DROP|CREATE|GRANT|REVOKE|DELETE|INSERT|UPDATE|TRUNCATE)\b/gim)
