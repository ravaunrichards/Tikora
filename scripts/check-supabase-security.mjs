import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const migration = read('supabase/migrations/20261220000100_harden_public_function_default_privileges.sql')
const followupMigration = read('supabase/migrations/20261220000200_harden_supabase_admin_function_defaults.sql')
const workflow = read('.github/workflows/ci.yml')
const backend = read('supabase/functions/tikora-supabase-control/index.ts')
const ui = read('src/SupabaseControlCentre.tsx')
const packageJson = JSON.parse(read('package.json'))

assert.match(
  migration,
  /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;/i,
  'Future public-schema functions created by postgres must not automatically be executable by client roles.',
)
assert.match(
  followupMigration,
  /ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public\s+REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;/i,
  'Future public-schema functions created by supabase_admin must not automatically be executable by client roles.',
)
assert.ok(followupMigration.includes("'postgres'::regrole, 'supabase_admin'::regrole"), 'The follow-up migration must verify both privileged owners.')
assert.ok(migration.includes('Existing function grants are intentionally unchanged'))
assert.ok(followupMigration.includes('Existing function grants are intentionally unchanged'))
assert.ok(migration.includes('aclexplode(function_acl)'), 'The original migration must verify its default ACL.')
assert.ok(followupMigration.includes('aclexplode(defaults.defaclacl)'), 'The follow-up migration must verify both default ACLs.')
assert.ok(followupMigration.includes('RAISE EXCEPTION'), 'The follow-up migration must fail if client EXECUTE defaults remain.')
assert.ok(followupMigration.includes("ILIKE '%search_path%'"), 'The follow-up migration must verify pinned search_path on exposed SECURITY DEFINER functions.')
assert.ok(followupMigration.includes('require_tikora_admin'), 'The follow-up migration must verify authorization guards on authenticated admin RPCs.')
assert.match(followupMigration, /explicitly GRANT EXECUTE|Existing function grants are intentionally unchanged/i)
assert.doesNotMatch(
  followupMigration,
  /REVOKE\s+EXECUTE\s+ON\s+ALL\s+FUNCTIONS/i,
  'Do not revoke existing RPC permissions and break Tikora features.',
)
assert.ok(packageJson.scripts['check:supabase-security'], 'The security regression check must be registered in package.json.')
assert.ok(workflow.includes('npm run check:supabase-security'), 'CI must execute the Supabase security regression check.')
assert.ok(backend.includes('password_hibp_enabled'), 'The server must allow the supported leaked-password protection setting.')
assert.ok(backend.includes('safePasswordSettings'), 'Safe password policy values must remain readable while secrets are redacted.')
assert.ok(ui.includes("key: 'password_hibp_enabled'"), 'The Super Admin UI must expose the setting.')
console.log('Verified least-privilege public function defaults for postgres and supabase_admin without revoking existing Tikora function permissions.')
