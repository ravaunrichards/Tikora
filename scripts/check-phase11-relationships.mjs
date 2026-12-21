import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const migration = readFileSync('supabase/migrations/20261221007000_phase11_relationships_fan_clubs.sql', 'utf8')
const app = readFileSync('src/FanClub.tsx', 'utf8')
const mainApp = readFileSync('src/App.tsx', 'utf8')
const requestsUi = readFileSync('src/RelationshipRequests.tsx', 'utf8')

for (const token of [
  'create table if not exists public.friend_requests',
  'create table if not exists public.follow_requests',
  'create table if not exists public.follow_lists',
  'public.request_tikora_follow',
  'public.respond_tikora_follow_request',
  'public.send_tikora_friend_request',
  'public.respond_tikora_friend_request',
  'public.get_tikora_mutual_friends',
  "visibility in ('public','followers','friends','private')",
  "visibility='friends'",
  'create table if not exists public.fan_club_membership_requests',
  'public.request_tikora_fan_club_membership',
  'public.respond_tikora_fan_club_membership',
  'create table if not exists public.fan_club_events',
  'drop policy if exists "active accounts can create follows"',
  'drop policy if exists "users may join an enabled fan club as themselves"',
]) assert.ok(migration.includes(token), `Phase 11 migration is missing: ${token}`)

assert.equal((migration.match(/create or replace function public\.get_tikora_fan_club_directory/g) ?? []).length, 1, 'Fan Club directory function must be defined exactly once')
assert.equal((migration.match(/create table if not exists public\.fan_club_membership_requests/g) ?? []).length, 1, 'Fan Club membership request table must be defined exactly once')

const fanClubColumnsAt = migration.indexOf('add column if not exists visibility text not null default \'public\'')
const fanClubPolicyAt = migration.indexOf('create policy "fan clubs visible when enabled, owned or joined"')
assert.ok(fanClubColumnsAt >= 0 && fanClubPolicyAt > fanClubColumnsAt, 'Fan Club privacy columns must be added before policies reference them')
const directoryFunction = migration.slice(migration.indexOf('create or replace function public.get_tikora_fan_club_directory'), migration.indexOf('revoke all on function public.get_tikora_fan_club_directory'))
assert.ok(directoryFunction.includes('set row_security=off as $') && directoryFunction.includes('$;'), 'Fan Club directory SQL function must use valid dollar-quoted body syntax')

assert.match(migration, /friend_requests_participant_read[\s\S]*sender_id=\(select auth\.uid\(\)\) or recipient_id=\(select auth\.uid\(\)\)/)
assert.match(migration, /follow_requests_participant_read[\s\S]*follower_id=\(select auth\.uid\(\)\) or followed_id=\(select auth\.uid\(\)\)/)
assert.match(migration, /fan_club_membership_requests_participant_read[\s\S]*user_id=\(select auth\.uid\(\)\)/)
assert.match(migration, /where c\.enabled=true and \(c\.visibility='public' or c\.creator_id=auth\.uid\(\) or public\.is_tikora_fan_club_member\(c\.id\)\)/)
assert.ok(app.includes("get_tikora_fan_club_directory"), 'Existing Fan Club UI should remain connected')
assert.ok(mainApp.includes("rpc('request_tikora_follow'"), 'Follow UI must use the private-account request workflow')
assert.ok(!mainApp.includes("from('follows').insert"), 'Follow UI must not bypass private-account requests with direct inserts')
assert.ok(mainApp.includes("'Requests'"), 'Friends navigation must expose relationship requests')
assert.ok(requestsUi.includes("respond_tikora_friend_request") && requestsUi.includes("respond_tikora_follow_request"), 'Request UI must support both friend and private follow decisions')
assert.ok(app.includes("request_tikora_fan_club_membership"), 'Fan Club join UI must use the privacy-aware membership workflow')
assert.ok(!app.includes("from('fan_club_memberships').insert"), 'Fan Club UI must not bypass membership requests with direct inserts')
console.log('Phase 11 relationship and Fan Club migration contract checks passed.')
