import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261220233057_phase6_discovery_ranking_engine.sql', import.meta.url), 'utf8')
const hub = await readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8')

test('Phase 5 schema migration is ordered before Phase 6 ranking functions', async () => {
  const { readdir } = await import('node:fs/promises')
  const files = await readdir(new URL('../supabase/migrations/', import.meta.url))
  const phase5 = files.find((name) => name.endsWith('_phase5_media_publishing.sql'))
  const phase6 = files.find((name) => name.endsWith('_phase6_discovery_ranking_engine.sql'))
  assert.ok(phase5)
  assert.ok(phase6)
  assert.ok(phase5.localeCompare(phase6) < 0, 'Phase 5 must add posts.status and media columns before Phase 6 reads them')
})

test('recommendation preference, view history and feedback tables are protected by RLS', () => {
  for (const table of ['user_recommendation_preferences', 'post_view_events', 'post_recommendation_feedback']) {
    assert.match(migration, new RegExp('alter table public\\\\.' + table + ' enable row level security', 'i'))
  }
  assert.match(migration, /users manage their recommendation preferences/i)
  assert.match(migration, /users record their own post views/i)
  assert.match(migration, /users manage their own recommendation feedback/i)
})

test('server-side discovery, search and ranking RPCs use real platform tables', () => {
  for (const rpc of [
    'get_tikora_discovery_feed', 'get_tikora_trending_hashtags',
    'search_tikora_creators', 'search_tikora_posts',
    'get_tikora_creator_rankings', 'get_tikora_host_rankings',
    'get_tikora_gifter_rankings', 'get_tikora_live_discovery',
  ]) assert.match(migration, new RegExp('function public\\\\.' + rpc + '\\\\b', 'i'))
  assert.match(migration, /public\\.post_likes/i)
  assert.match(migration, /public\\.comments/i)
  assert.match(migration, /public\\.post_reposts/i)
  assert.match(migration, /public\\.gift_events/i)
})

test('DiscoveryHub connects feed, search, LIVE, ranking and preference controls to Supabase RPCs', () => {
  for (const rpc of [
    'get_tikora_discovery_feed', 'get_tikora_trending_hashtags',
    'search_tikora_creators', 'search_tikora_posts',
    'get_tikora_creator_rankings', 'get_tikora_host_rankings',
    'get_tikora_gifter_rankings', 'get_tikora_live_discovery',
    'set_tikora_recommendation_preferences', 'reset_tikora_recommendation_preferences',
    'record_tikora_post_view', 'set_tikora_post_recommendation_feedback',
  ]) assert.match(hub, new RegExp("rpc\\\\('" + rpc + "'"))
  assert.doesNotMatch(hub, /notify=\\{onNotify\\}/)
  assert.match(hub, /value="day"/)
  assert.match(hub, /value="week"/)
  assert.match(hub, /value="month"/)
  assert.match(hub, /value="year"/)
})

test('ranking integrity down-ranks coordinated new-account engagement without banning users', async () => {
  const integrity = await readFile(new URL('../supabase/migrations/20261220233300_phase6_engagement_integrity.sql', import.meta.url), 'utf8')
  assert.match(integrity, /private\\.is_tikora_suspicious_post_engagement/i)
  assert.match(integrity, /new_actor_count/i)
  assert.match(integrity, /early_actor_count/i)
  assert.match(integrity, /then 0\\.10 else 1\\.0 end/i)
  assert.match(integrity, /down-rank content, never to ban accounts/i)
  assert.match(integrity, /and not private\\.is_tikora_suspicious_post_engagement\\(p\\.id\\)/i)
})

test('view events cannot be written directly and server bounds reported watch time', async () => {
  const integrity = await readFile(new URL('../supabase/migrations/20261220233400_phase6_view_signal_integrity.sql', import.meta.url), 'utf8')
  assert.match(integrity, /revoke insert, update on table public\\.post_view_events/i)
  assert.match(integrity, /security definer/i)
  assert.match(integrity, /extract\\(epoch from\\(now\\(\\)-public\\.post_view_events\\.last_viewed_at\\)\\)/i)
  assert.match(integrity, /grant execute on function public\\.record_tikora_post_view/i)
})
