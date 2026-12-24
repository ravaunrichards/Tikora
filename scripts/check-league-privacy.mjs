import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const migration = read('supabase/migrations/20261223172908_169_filter_private_accounts_from_league_division_rankings.sql')
const previous = read('supabase/migrations/20261222100000_150_activate_league_divisions_d5_default.sql')
const packageJson = JSON.parse(read('package.json'))
const workflow = read('.github/workflows/ci.yml')

assert.match(migration, /create or replace function public\\.get_tikora_weekly_league_rankings_by_division/i)
assert.match(migration, /public\\.is_tikora_account_active\\(m\\.user_id\\)/)
assert.match(migration, /select preferences\\.profile_private[\\s\\S]*?where preferences\\.user_id = m\\.user_id/)
assert.match(migration, /not coalesce\\([\\s\\S]*?profile_private[\\s\\S]*?false\\)/)
assert.match(migration, /has_function_privilege\\(\\s*'anon'/)
assert.match(migration, /has_function_privilege\\(\\s*'authenticated'/)
assert.match(migration, /pg_get_functiondef\\([\\s\\S]*?is_tikora_account_active[\\s\\S]*?profile_private/)
assert.doesNotMatch(migration, /revoke\\s+execute/i, 'Keep the intentionally public RPC grants intact.')
assert.match(previous, /grant execute on function public\\.get_tikora_weekly_league_rankings_by_division\\(text, integer\\) to anon, authenticated/i)
assert.equal(packageJson.scripts['check:league-privacy'], 'node scripts/check-league-privacy.mjs')
assert.match(workflow, /npm run check:league-privacy/)
console.log('League division privacy contract checks passed.')
