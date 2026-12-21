import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const migrationNames = readdirSync('supabase/migrations').filter((name) => name.endsWith('.sql'))
assert.ok(migrationNames.length > 0, 'Supabase migrations must exist.')
assert.ok(
  migrationNames.every((name) => !/tikora/i.test(name)),
  'Supabase migration filenames must not contain the product name.'
)
const migration = read('supabase/migrations/20261219231301_081_harden_public_function_default_privileges.sql')
const privacyMigration = read('supabase/migrations/20261219232312_082_respect_private_profiles_in_discovery.sql')
const workflow = read('.github/workflows/ci.yml')
const backend = read('supabase/functions/tikora-supabase-control/index.ts')
const ui = read('src/SupabaseControlCentre.tsx')
const packageJson = JSON.parse(read('package.json'))

assert.match(migration, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;/i)
assert.match(migration, /Existing function grants are intentionally unchanged/)
assert.ok(migration.includes('aclexplode(function_acl)'))
assert.ok(migration.includes('RAISE EXCEPTION'))
assert.ok(migration.includes("ILIKE '%search_path%'"))
assert.ok(migration.includes('require_tikora_admin'))
assert.match(migration, /explicitly GRANT EXECUTE/)
assert.doesNotMatch(migration, /REVOKE\s+EXECUTE\s+ON\s+ALL\s+FUNCTIONS/i)

for (const fn of [
  'get_tikora_daily_creator_rankings',
  'get_tikora_daily_creator_ranking_history',
  'get_tikora_weekly_league_rankings',
  'get_tikora_fan_club_directory',
]) {
  assert.ok(privacyMigration.includes('public.' + fn), 'Privacy migration must update ' + fn)
}
assert.equal((privacyMigration.match(/profile_private/g) || []).length >= 4, true, 'Every public discovery RPC must respect private profiles.')
assert.match(privacyMigration, /CREATE OR REPLACE preserves the existing grants/)
assert.doesNotMatch(privacyMigration, /REVOKE\s+EXECUTE/i, 'Privacy repair must preserve current RPC permissions.')
assert.ok(privacyMigration.includes('has_function_privilege'), 'Migration must assert that existing API grants remain.')
assert.ok(packageJson.scripts['check:supabase-security'])
assert.ok(workflow.includes('npm run check:supabase-security'))
assert.ok(backend.includes('password_hibp_enabled'))
assert.ok(backend.includes('safePasswordSettings'))
assert.ok(ui.includes("key: 'password_hibp_enabled'"))
console.log('Verified least-privilege RPC defaults and private-account filtering for public discovery endpoints.')
