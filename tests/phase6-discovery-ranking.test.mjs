import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261220233057_092_Discovery_Ranking_Engine.sql', import.meta.url), 'utf8')
const hub = await readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8')
const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')

test('Phase 5 schema migration is ordered before Phase 6 ranking functions', async () => {
  const { readdir } = await import('node:fs/promises')
  const files = await readdir(new URL('../supabase/migrations/', import.meta.url))
  const phase5 = files.find((name) => name.toLowerCase().endsWith('_091_media_publishing.sql'))
  const phase6 = files.find((name) => name.toLowerCase().endsWith('_092_discovery_ranking_engine.sql'))
  assert.ok(phase5)
  assert.ok(phase6)
  assert.ok(phase5.localeCompare(phase6) < 0, 'Phase 5 must add posts.status and media columns before Phase 6 reads them')
})

test('recommendation preference, view history and feedback tables are protected by RLS', () => {
  for (const table of ['user_recommendation_preferences', 'post_view_events', 'post_recommendation_feedback']) {
    assert.ok(migration.includes('alter table public.' + table + ' enable row level security'))
  }
  assert.ok(migration.includes('users manage their recommendation preferences'))
  assert.ok(migration.includes('users record their own post views'))
  assert.ok(migration.includes('users manage their own recommendation feedback'))
})

test('server-side discovery, search and ranking RPCs use real platform tables', () => {
  for (const rpc of [
    'get_tikora_discovery_feed', 'get_tikora_trending_hashtags',
    'search_tikora_creators', 'search_tikora_posts',
    'get_tikora_creator_rankings', 'get_tikora_host_rankings',
    'get_tikora_gifter_rankings', 'get_tikora_live_discovery',
  ]) assert.ok(migration.includes('function public.' + rpc))
  for (const table of ['public.post_likes', 'public.comments', 'public.post_reposts', 'public.gift_events']) {
    assert.ok(migration.includes(table), 'Ranking SQL must use ' + table)
  }
})

test('For You and discovery feeds paginate with bounded pages, deduplication and a retryable scroll sentinel', () => {
  assert.ok(hub.includes('const DISCOVERY_FEED_PAGE_SIZE = 20'))
  assert.ok(hub.includes('const DISCOVERY_FEED_MAX_OFFSET = 5000'))
  assert.ok(hub.includes('Math.min(nextOffset, DISCOVERY_FEED_MAX_OFFSET)'))
  assert.ok(hub.includes('offset < DISCOVERY_FEED_MAX_OFFSET'))
  assert.ok(hub.includes('p_offset: offset'))
  assert.ok(hub.includes('const nextOffset = offset + rows.length'))
  assert.ok(hub.includes('paging.hasMore = rows.length === DISCOVERY_FEED_PAGE_SIZE'))
  assert.ok(hub.includes('const existingIds = new Set(current.map((row) => row.post_id))'))
  assert.ok(hub.includes('new IntersectionObserver'))
  assert.ok(hub.includes("rootMargin: '480px 0px'"))
  assert.ok(hub.includes('Load more posts'))
  assert.ok(hub.includes('Retry feed'))
  assert.ok(hub.includes('feedAutoLoadPaused'))
  assert.ok(hub.includes('You are all caught up.'))

})

test('Discovery creator search uses the shared signed-in follow state and action', () => {
  assert.ok(hub.includes('followedCreatorIds: string[]'))
  assert.ok(hub.includes("onToggleFollow: (creatorId: string) => Promise<'following' | 'requested' | 'unfollowed' | 'failed'>"))
  assert.ok(hub.includes('const creatorId = creator.creator_id'))
  assert.ok(hub.includes('const isFollowing = followedCreatorIds.includes(creatorId)'))
  assert.ok(hub.includes('await onToggleFollow(creatorId)'))
  assert.ok(hub.includes("catch (cause) {\n      onNotify(cause instanceof Error ? cause.message : 'The follow action could not be completed.')"))
  assert.ok(hub.includes('setFollowBusyIds((current) => current.filter((id) => id !== creatorId))'))
  assert.ok(hub.includes('aria-pressed={isFollowing}'))
  assert.ok(hub.includes('disabled={!session || isBusy || isSelf}'))
  assert.ok(hub.includes('const isSelf = creatorId === session?.user.id'))
  assert.ok(app.includes('followedCreatorIds={followedCreators}'))
  assert.ok(app.includes('onToggleFollow={toggleFollow}'))
  assert.ok(hub.includes('toggleCreatorFollow(room.host_id)'))
  assert.ok(hub.includes('toggleCreatorFollow(creatorId)'))
  assert.ok(hub.includes('row.creator_id ?? row.host_id ?? row.gifter_id'))
})

test('DiscoveryHub connects feed, search, LIVE, ranking and preference controls to Supabase RPCs', () => {
  for (const rpc of [
    'get_tikora_discovery_feed', 'get_tikora_trending_hashtags',
    'search_tikora_creators', 'search_tikora_posts',
    'get_tikora_creator_rankings', 'get_tikora_host_rankings',
    'get_tikora_gifter_rankings', 'get_tikora_live_discovery',
    'set_tikora_recommendation_preferences', 'reset_tikora_recommendation_preferences',
    'record_tikora_post_view', 'set_tikora_post_recommendation_feedback',
  ]) assert.ok(hub.includes(".rpc('" + rpc + "'") || (rpc.includes('rankings') && hub.includes(rpc)))
  assert.ok(!hub.includes('notify={onNotify}'))
  for (const period of ['day', 'week', 'month', 'year']) assert.ok(hub.includes('value="' + period + '"'))
})

test('ranking integrity down-ranks coordinated new-account engagement without banning users', async () => {
  const integrity = await readFile(new URL('../supabase/migrations/20261220233300_094_Engagement_Integrity.sql', import.meta.url), 'utf8')
  assert.ok(integrity.includes('private.is_tikora_suspicious_post_engagement'))
  assert.ok(integrity.includes('new_actor_count'))
  assert.ok(integrity.includes('early_actor_count'))
  assert.ok(integrity.includes('then 0.10 else 1.0 end'))
  assert.ok(integrity.includes('down-rank content, never to ban accounts'))
  assert.ok(integrity.includes('and not private.is_tikora_suspicious_post_engagement(p.id)'))
})

test('view events cannot be written directly and server bounds reported watch time', async () => {
  const integrity = await readFile(new URL('../supabase/migrations/20261220233400_095_View_Signal_Integrity.sql', import.meta.url), 'utf8')
  assert.ok(integrity.includes('revoke insert, update on table public.post_view_events'))
  assert.ok(integrity.includes('security definer'))
  assert.ok(integrity.includes('extract(epoch from(now()-public.post_view_events.last_viewed_at))'))
  assert.ok(integrity.includes('grant execute on function public.record_tikora_post_view'))
})
