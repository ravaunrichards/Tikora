import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261223173400_174_relationship_graph_requests_privacy.sql', import.meta.url), 'utf8')
const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
const profileStyles = await readFile(new URL('../src/public-profile.css', import.meta.url), 'utf8')

test('friendships are explicit accepted requests, not inferred mutual follows', () => {
  assert.match(migration, /create table if not exists public\.tikora_friend_requests/i)
  assert.match(migration, /status text not null default 'pending' check \(status in \('pending','accepted','rejected','cancelled'\)\)/i)
  assert.match(migration, /send_tikora_friend_request/i)
  assert.match(migration, /respond_tikora_friend_request/i)
  assert.match(migration, /status = 'accepted'/i)
})

test('private-account follow requests require approval before a follow row exists', () => {
  assert.match(migration, /create table if not exists public\.tikora_follow_requests/i)
  assert.match(migration, /request_tikora_follow/i)
  assert.match(migration, /respond_tikora_follow_request/i)
  assert.match(migration, /if v_private then[\s\S]*?return 'requested'/i)
  assert.match(migration, /insert into public\.follows\(follower_id, followed_id\)[\s\S]*?on conflict/i)
  assert.match(migration, /profile_private[\s\S]*?not coalesce/i)
})

test('relationship preferences, custom creator lists and follower management are owner-scoped', () => {
  for (const table of ['tikora_relationship_preferences','tikora_follow_lists','tikora_follow_list_members']) {
    assert.ok(migration.includes('public.' + table))
  }
  assert.match(migration, /remove_tikora_follower/i)
  assert.match(migration, /owner_id = \(select auth\.uid\(\)\)/i)
})

test('follower growth and friend suggestions are server-derived and bounded', () => {
  assert.match(migration, /get_tikora_follower_growth/i)
  assert.match(migration, /generate_series/i)
  assert.match(migration, /get_tikora_friend_suggestions/i)
  assert.match(migration, /limit greatest\(1, least\(coalesce\(p_limit, 20\), 50\)\)/i)
})

test('blocking cancels outstanding friend and follow requests', () => {
  assert.match(migration, /cleanup_tikora_relationship_requests_on_block/i)
  assert.match(migration, /create trigger tikora_cleanup_relationship_requests_on_block after insert on public\.blocks/i)
})

test('all relationship RPCs are restricted to authenticated callers', () => {
  assert.match(migration, /revoke all on function public\.send_tikora_friend_request\(uuid\) from public, anon/i)
  assert.match(migration, /grant execute on function public\.send_tikora_friend_request\(uuid\) to authenticated/i)
  assert.match(migration, /revoke all on function public\.get_tikora_follower_growth\(integer\) from public, anon/i)
})


test('registered profile follow action routes private accounts through follow-request RPC', () => {
  assert.match(app, /rpc\('request_tikora_follow', \{ p_target_id: creatorId \}\)/)
  assert.match(app, /Follow request sent/)
  assert.match(app, /Requested · Cancel/)
  assert.match(app, /rpc\('cancel_tikora_follow_request'/)
})

test('profile exposes a distinct friend request action and incoming requests can be accepted or declined', () => {
  assert.match(app, /rpc\('send_tikora_friend_request', \{ p_recipient_id: creatorId \}\)/)
  assert.match(app, /respond_tikora_friend_request/)
  assert.match(app, /respond_tikora_follow_request/)
  assert.match(app, /Friend request sent/)
  assert.match(app, /CONNECTION REQUESTS/)
  assert.match(app, /Accept/)
  assert.match(app, /Decline/)
})

test('Friends view uses accepted friend requests, not mutual follows, and followers can be removed', () => {
  assert.match(app, /friendCreatorIds\.includes\(creator\.id\)/)
  assert.match(app, /rpc\('remove_tikora_follower', \{ p_follower_id: followerId \}\)/)
  assert.match(app, /Remove follower/)
})

test('relationship request inbox has responsive styling', () => {
  assert.match(profileStyles, /\.relationship-requests-panel/)
  assert.match(profileStyles, /\.relationship-request-row/)
  assert.match(profileStyles, /@media\(max-width:560px\)[\s\S]*\.relationship-request-row/)
})


test('relationship privacy controls persist per authenticated owner and custom lists are owner scoped', () => {
  assert.match(app, /saveRelationshipPreference/)
  assert.match(app, /tikora_relationship_preferences/)
  assert.match(app, /Allow friend requests/)
  assert.match(app, /Show my followers/)
  assert.match(app, /Include me in profile suggestions/)
  assert.match(app, /createFollowList/)
  assert.match(app, /tikora_follow_list_members/)
  assert.match(app, /Add to list/)
})

test('follower analytics are loaded from the server and rendered as daily growth', () => {
  assert.match(app, /rpc\('get_tikora_follower_growth', \{ p_days: 30 \}\)/)
  assert.match(app, /Follower growth · 30 days/)
  assert.match(app, /followerGrowth\.map/)
  assert.match(migration, /get_tikora_follower_growth/)
})


test('public follower and following lists are served through privacy-aware RPCs', () => {
  assert.match(migration, /create or replace function public\.get_tikora_public_profile_relationships/i)
  assert.match(migration, /show_followers/)
  assert.match(migration, /show_following/)
  assert.match(migration, /show_mutual_connections/)
  assert.match(migration, /drop policy if exists "follows are visible" on public\.follows/i)
  assert.match(migration, /users read their own follow edges/)
  assert.match(app, /rpc\('get_tikora_public_profile_relationships'/)
  assert.match(app, /rpc\('get_tikora_public_profile_relationship_counts'/)
})

test('public profiles use the unified follow action while friend-request management remains available elsewhere', () => {
  assert.match(migration, /cancel_tikora_friend_request/)
  assert.match(app, /cancelFriendRequest/)
  assert.doesNotMatch(app, /Cancel friend request/)
  assert.doesNotMatch(app, /Add friend/)
  assert.match(app, /publicCreatorCounts\.friends/)
  assert.match(app, /openRelationshipList\(profile\.id, 'Friends'/)
})

test('privacy controls and creator lists are rendered in the Friends workspace', () => {
  assert.match(app, /Relationship controls/)
  assert.match(app, /Curated creator lists/i)
  assert.match(app, /Create list/)
  assert.match(app, /Add to list/)
  assert.match(app, /Follower growth · 30 days/)
})


test('Discover people consumes server-ranked friend suggestions', () => {
  assert.match(app, /rpc\('get_tikora_friend_suggestions', \{ p_limit: 50 \}\)/)
  assert.match(app, /friendSuggestionIds\.includes\(creator\.id\)/)
})

test('custom creator lists support membership loading, rename, deletion and removal', () => {
  assert.match(app, /from\('tikora_follow_list_members'\)\.select\('user_id'\)/)
  assert.match(app, /async function renameFollowList/)
  assert.match(app, /async function deleteFollowList/)
  assert.match(app, /async function removeCreatorFromList/)
  assert.match(app, /Remove from list/)
})

test('profile privacy helper uses valid PostgreSQL dollar-quoted function body', () => {
  assert.match(migration, /create or replace function public\.is_tikora_profile_private\(p_profile_id uuid\)[\s\S]*?as \$\$[\s\S]*?\$\$;/i)
  assert.doesNotMatch(migration, /create or replace function public\.is_tikora_profile_private\(p_profile_id uuid\)[\s\S]*?as \$\n/)
})


test('relationship database types include the new tables and RPC contracts', async () => {
  const types = await readFile(new URL('../src/types/database.types.ts', import.meta.url), 'utf8')
  for (const table of ['tikora_relationship_preferences','tikora_friend_requests','tikora_follow_requests','tikora_follow_lists','tikora_follow_list_members']) {
    assert.match(types, new RegExp(table))
  }
  for (const rpc of ['get_tikora_friend_suggestions','get_tikora_follower_growth','get_tikora_public_profile_relationships','request_tikora_follow','send_tikora_friend_request','remove_tikora_follower']) {
    assert.match(types, new RegExp(rpc))
  }
})


test('relationship SQL helper functions use valid PostgreSQL dollar-quoted bodies', () => {
  assert.doesNotMatch(migration, /^as \$$/m)
  for (const signature of [
    'is_tikora_profile_private(p_profile_id uuid)',
    'is_tikora_friend(p_peer_id uuid)',
    'get_tikora_discovery_feed(',
  ]) {
    const start = migration.indexOf('create or replace function public.' + signature)
    assert.notEqual(start, -1, 'Missing function: ' + signature)
    const bodyStart = migration.indexOf('as $$', start)
    const bodyEnd = migration.indexOf('$$;', bodyStart + 5)
    assert.ok(bodyStart > start && bodyEnd > bodyStart, 'Function has invalid dollar quoting: ' + signature)
  }
})
