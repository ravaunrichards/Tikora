import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migrationPath = new URL('../supabase/migrations/250_Account_Deletion_Preflight.sql', import.meta.url)
const functionPath = new URL('../supabase/functions/delete-tikora-account/index.ts', import.meta.url)

test('account deletion preflight is read-only and service-role-only', async () => {
  const sql = await readFile(migrationPath, 'utf8')
  assert.match(sql, /security definer/i)
  assert.match(sql, /set search_path = ''/i)
  assert.match(sql, /set row_security = off/i)
  assert.match(sql, /auth\.role\(\) is distinct from 'service_role'/i)
  assert.match(sql, /confdeltype in \('a', 'r'\)/i)
  assert.match(sql, /revoke all on function public\.preflight_tikora_account_deletion\(uuid\) from public, anon, authenticated/i)
  assert.match(sql, /grant execute on function public\.preflight_tikora_account_deletion\(uuid\) to service_role/i)
  assert.doesNotMatch(sql, /\b(delete from|update public\.)/i)
})

test('account deletion checks retained references before removing media or auth identity', async () => {
  const source = await readFile(functionPath, 'utf8')
  const preflight = source.indexOf('preflight_tikora_account_deletion')
  const mediaCleanup = source.indexOf('await removeUserMedia(user.id)')
  const authDeletion = source.indexOf('admin.auth.admin.deleteUser(user.id, false)')
  assert.ok(preflight >= 0, 'Deletion preflight RPC must be called')
  assert.ok(mediaCleanup > preflight, 'Preflight must run before media cleanup')
  assert.ok(authDeletion > mediaCleanup, 'Auth deletion must remain after media cleanup')
  assert.match(source, /deletionBlockers\.length > 0/)
  assert.match(source, /response\(409,/)
  assert.match(source, /No account media or account data was removed/)
})
