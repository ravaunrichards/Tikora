import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const admin = await readFile(new URL('../supabase/functions/nightstream-admin-control/index.ts', import.meta.url), 'utf8')
const migration = await readFile(new URL('../supabase/migrations/248_Nightstream_Creator_Follows.sql', import.meta.url), 'utf8')

test('Nightstream admin operations require the existing TIKORA super_admin role', () => {
  assert.match(admin, /auth\.getUser\(\)/)
  assert.match(admin, /from\('tikora_admins'\)/)
  assert.match(admin, /eq\('role', 'super_admin'\)/)
  assert.match(admin, /if \(!owner\) return json\(\{ error: 'Owner administrator access required' \}, 403\)/)
})

test('admin moderation supports report, creator, media, chat and participant review', () => {
  for (const action of ['review-report', 'review-creator', 'review-media', 'moderate-chat', 'remove-participant']) {
    assert.match(admin, new RegExp("body\.action === '" + action + "'"))
  }
  assert.match(admin, /await admin\.from\('nightstream_audit_events'\)\.insert/)
})

test('participant removal protects the host and removes a connected participant from LiveKit', () => {
  assert.match(admin, /The host must end the room/)
  assert.match(admin, /createLiveKitRoomService/)
  assert.match(admin, /removeParticipant\(room\.room_key, target\.identity\)/)
  assert.match(admin, /state: 'removed', can_publish: false/)
})

test('creator follows are RLS-gated to eligible users and approved creators', () => {
  assert.match(migration, /public\.nightstream_has_access\(\)/)
  assert.match(migration, /creator_status = 'approved'/)
  assert.match(migration, /follower_id <> creator_id/)
  assert.match(migration, /primary key \(follower_id, creator_id\)/)
})

test('owner administrator is protected from room participant removal',()=>{assert.match(admin,/owner administrator cannot be removed from a Nightstream room/i);assert.match(admin,/eq\('role', 'super_admin'\)/)})
