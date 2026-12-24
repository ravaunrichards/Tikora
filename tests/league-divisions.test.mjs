import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261222100000_150_activate_league_divisions_d5_default.sql', import.meta.url), 'utf8')
const rankings = await readFile(new URL('../src/Rankings.tsx', import.meta.url), 'utf8')

test('League membership defaults existing and newly created accounts to D5', () => {
  assert.match(migration, /division text not null default 'D5'/)
  assert.match(migration, /values \(new\.id, 'D5'\)/)
  assert.match(migration, /select p\.id, 'D5'[\s\S]*on conflict \(user_id\) do nothing/)
  assert.match(migration, /after insert on public\.profiles/)
})

test('League membership is protected from direct client writes', () => {
  assert.match(migration, /enable row level security/)
  assert.match(migration, /revoke all on public\.league_memberships from public, anon, authenticated/)
  assert.match(migration, /users read their own League membership/)
})

test('League leaderboard is division-scoped and includes zero-point members', () => {
  assert.match(migration, /get_tikora_weekly_league_rankings_by_division/)
  assert.match(migration, /coalesce\(s\.points, 0\)::bigint/)
  assert.match(rankings, /get_tikora_weekly_league_rankings_by_division/)
  assert.match(rankings, /p_division: leagueDivision/)
  assert.match(rankings, /const LEAGUE_DIVISIONS = \['D5', 'D4'/)
})
