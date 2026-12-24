import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migrationPath = new URL('../supabase/migrations/20261223173300_173_respect_for_you_personalization_opt_out.sql', import.meta.url)
const sourcePath = new URL('../supabase/migrations/20261220233300_094_engagement_integrity.sql', import.meta.url)

const migration = await readFile(migrationPath, 'utf8')
const previous = await readFile(sourcePath, 'utf8')
const hub = await readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8')

test('personalization opt-out migration replaces the existing discovery feed RPC', () => {
  assert.match(migration, /create\s+or\s+replace\s+function\s+public\.get_tikora_discovery_feed/i)
  assert.match(migration, /returns\s+table\s*\(/i)
  assert.match(migration, /security\s+definer/i)
  assert.match(migration, /set\s+row_security\s*=\s*off/i)
})

test('every viewer-specific For You ranking multiplier respects the personalization opt-out', () => {
  const personalizedSignals = [
    /when\s*\(select\s+personalized\s+from\s+viewer\)\s+and\s+follows_author\s+then\s+1\.35\s+else\s+1\.0/i,
    /when\s*\(select\s+personalized\s+from\s+viewer\)\s+and\s+mutual_friend\s+then\s+1\.15\s+else\s+1\.0/i,
    /when\s*\(select\s+personalized\s+from\s+viewer\)\s+and\s+viewer_liked\s+then\s+0\.65\s+else\s+1\.0/i,
    /when\s*\(select\s+personalized\s+from\s+viewer\)\s+and\s+viewer_watched\s+then\s+0\.85\s+else\s+1\.0/i,
    /when\s*\(select\s+personalized\s+from\s+viewer\)\s+and\s+lower\(topic\)\s*=\s*any/i,
  ]
  for (const signal of personalizedSignals) assert.match(migration, signal)
})

test('opt-out preserves aggregate ranking, freshness and content-integrity scoring', () => {
  assert.match(migration, /unique_likers\s*\*\s*2/i)
  assert.match(migration, /unique_commenters\s*\*\s*3/i)
  assert.match(migration, /unique_reposters\s*\*\s*4/i)
  assert.match(migration, /exp\s*\(/i)
  assert.match(migration, /case\s+when\s+suspicious_engagement\s+then\s+0\.10\s+else\s+1\.0/i)
})

test('migration retains private-account, visibility, block, feedback and bounded pagination checks', () => {
  for (const required of [
    'public.is_tikora_account_active(p.author_id)',
    'public.is_tikora_user_blocked(p.author_id)',
    'ap.profile_private',
    "p.visibility = 'public'",
    "p.visibility = 'followers'",
    'public.post_recommendation_feedback',
    'least(coalesce(p_limit, 20), 50)',
    'least(coalesce(p_offset, 0), 5000)',
  ]) assert.ok(migration.includes(required), 'Missing retained safeguard: ' + required)
})

test('the original ranking used viewer activity outside the personalization preference', () => {
  assert.match(previous, /case\s+when\s+follows_author\s+then\s+1\.35/i)
  assert.match(previous, /case\s+when\s+mutual_friend\s+then\s+1\.15/i)
  assert.match(previous, /case\s+when\s+viewer_liked\s+then\s+0\.65/i)
  assert.match(previous, /case\s+when\s+viewer_watched\s+then\s+0\.85/i)
})


test('preference label accurately describes its discovery-wide scope', () => {
  assert.ok(hub.includes('Use my activity to personalise discovery recommendations'))
  assert.ok(!hub.includes('Use my activity to personalise For You'))
})
