import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = process.cwd()
const migration = await readFile(join(root, 'supabase/migrations/20261216051037_031_platform_account_moderation.sql'), 'utf8')
const lifecycle = await readFile(join(root, 'supabase/migrations/20261216051025_025_video_gifts_verification_account_lifecycle.sql'), 'utf8')
const rankings = await readFile(join(root, 'supabase/migrations/20261216051006_020_daily_creator_rankings_popular_live.sql'), 'utf8')

assert.match(migration, /status in \('active', 'deactivated', 'banned'\)/)
assert.match(migration, /banned_at timestamptz/)
assert.match(migration, /pre_ban_status text/)
assert.match(migration, /current_setting\('request\.jwt\.claim\.role', true\).*service_role/s)
assert.doesNotMatch(migration, /auth\.role\(\)/)
assert.match(migration, /grant execute on function public\.set_tikora_account_moderation_status\(uuid, text, text\) to service_role/i)
assert.match(migration, /revoke all on function public\.set_tikora_account_moderation_status\(uuid, text, text\) from public, anon, authenticated/i)
assert.match(migration, /public\.is_tikora_account_active\(e\.recipient_id\)/)
assert.match(migration, /public\.is_tikora_account_active\(s\.user_id\)/)
assert.match(migration, /public\.is_tikora_account_active\(r\.host_id\)/)
assert.match(migration, /This account is restricted by Tikora/)
assert.match(lifecycle, /on public\.profiles as restrictive for select/i)
assert.match(lifecycle, /on public\.live_rooms as restrictive for select/i)
assert.match(rankings, /create or replace function public\.get_tikora_weekly_league_rankings/i)

// Banned/deactivated accounts must not leak into any public creator or LIVE ranking.
const activeFunctionStart = migration.indexOf('create or replace function public.is_tikora_account_active')
const activeFunctionBodyStart = migration.indexOf('as $', activeFunctionStart)
const activeFunctionBodyEnd = migration.indexOf('$;', activeFunctionBodyStart)
assert.ok(activeFunctionStart >= 0 && activeFunctionBodyStart >= 0 && activeFunctionBodyEnd > activeFunctionBodyStart)
assert.match(migration.slice(activeFunctionStart, activeFunctionBodyEnd), /lifecycle\.status = 'active'/)

for (const functionName of [
  'get_tikora_daily_creator_rankings',
  'get_tikora_daily_creator_ranking_history',
  'get_tikora_weekly_league_rankings',
  'get_tikora_popular_live',
]) {
  const start = migration.indexOf('create or replace function public.' + functionName)
  const bodyStart = migration.indexOf('as $', start)
  const bodyEnd = migration.indexOf('$;', bodyStart)
  assert.ok(start >= 0 && bodyStart >= 0 && bodyEnd > bodyStart, 'Missing moderated discovery RPC: ' + functionName)
  assert.match(migration.slice(start, bodyEnd), /public\.is_tikora_account_active\(/, functionName + ' must filter banned/deactivated accounts')
}

assert.match(lifecycle, /public\.is_tikora_account_active\(host_id\) or host_id = \(select auth\.uid\(\)\)/)
assert.match(lifecycle, /public\.is_tikora_account_active\(author_id\) or author_id = \(select auth\.uid\(\)\)/)

console.log('Verified JWT-claim service-role-only bans, preserved prior lifecycle state, and active-account filtering for public leaderboards and LIVE discovery.')
