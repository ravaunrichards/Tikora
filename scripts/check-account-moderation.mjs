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

console.log('Verified JWT-claim service-role-only bans, preserved prior lifecycle state, and active-account filtering for public leaderboards and LIVE discovery.')
