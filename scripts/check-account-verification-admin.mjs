import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const admin = read('src/AdminCentre.tsx')
const migration = read('supabase/migrations/064_Restore_Admin_Search_Verification_Accounts.sql')
const cleanupMigration = read('supabase/migrations/066_Remove_Obsolete_Verification_Search_RPC_Overload.sql')
const workflowMigration = read('supabase/migrations/065_Repair_Tikora_Admin_Verification_Workflow_Contracts.sql')

// Verification remains a standalone Admin Centre screen. Only the combined
// unfinished Verification & LIVE PRO section is retired.
assert.match(admin, /import VerificationAdmin from '\.\/VerificationAdmin'/)
assert.match(admin, /id: 'verification', label: 'Verification Accounts'/)
assert.match(admin, /tab === 'verification' && <VerificationAdmin \/>/)
assert.doesNotMatch(admin, /Verification & LIVE PRO|Phase8VerificationAdmin/)
assert.match(migration, /perform public\.require_tikora_admin\(\)/)
assert.match(migration, /limit v_limit offset v_offset/)
assert.match(migration, /v_search = ''/)
assert.match(migration, /grant execute on function public\.admin_search_verification_accounts\(text, integer, integer\) to authenticated/)
assert.match(cleanupMigration, /drop function if exists public\.admin_search_verification_accounts\(integer, text\)/)
assert.doesNotMatch(workflowMigration, /admin_search_verification_accounts\(p_search text\)/)
console.log('Unfinished Verification Admin Centre screens are absent; secure verification workflow database contracts and obsolete RPC cleanup remain intact.')
