import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const migration = await readFile('supabase/migrations/20261219224159_078_restrict_anonymous_account_status_rpc.sql', 'utf8')
assert.match(migration, /revoke execute on function public\.is_tikora_user_blocked\(uuid\) from anon/i)
console.log('Anonymous access to the signed-in account block-status RPC is revoked.')
