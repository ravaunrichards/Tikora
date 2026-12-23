import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261223160000_phase15_security_privacy_hardening.sql', import.meta.url), 'utf8')
const sqlRegression = await readFile(new URL('../supabase/tests/phase15_security_privacy.test.sql', import.meta.url), 'utf8')

test('division leaderboard excludes private and inactive accounts before ranking', () => {
  assert.match(migration, /public\.is_tikora_account_active\(m\.user_id\)/)
  assert.match(migration, /preferences\.profile_private/)
  assert.match(migration, /where preferences\.user_id = m\.user_id/)
  assert.match(migration, /set search_path = ''/)
  assert.match(migration, /set row_security = 'off'/)
})

test('division leaderboard preserves its public response contract and bounded pagination', () => {
  for (const field of ['creator_id uuid','display_name text','username text','avatar_url text','league_points bigint','cycle_start date','ranking_position bigint','league_division text']) {
    assert.ok(migration.includes(field), 'missing return field: ' + field)
  }
  assert.match(migration, /greatest\(1, least\(coalesce\(p_limit, 100\), 100\)\)/)
  assert.match(migration, /Invalid League division/)
})

test('migration verifies RLS and internal helper grant invariants', () => {
  assert.match(migration, /public tables have RLS disabled/)
  assert.match(migration, /is_tikora_account_active\(uuid\)/)
  assert.match(migration, /has_function_privilege\('anon'/)
  assert.match(sqlRegression, /profile_private/)
  assert.match(sqlRegression, /SECURITY DEFINER admin RPCs are executable by anon/)
  assert.match(sqlRegression, /public tables have RLS disabled/)
})
