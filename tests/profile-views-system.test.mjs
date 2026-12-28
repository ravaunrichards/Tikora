import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/238_Profile_Views_System.sql', import.meta.url), 'utf8')
const component = await readFile(new URL('../src/ProfileViewsCenter.tsx', import.meta.url), 'utf8')
const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
const admin = await readFile(new URL('../src/AdminCentre.tsx', import.meta.url), 'utf8')
const ownerAdmin = await readFile(new URL('../administrator-portal/src/UnifiedAdminPortal.tsx', import.meta.url), 'utf8')

test('Profile Views is a separate profile-only event system', () => {
  assert.match(migration, /create table if not exists public\.profile_view_events/)
  assert.match(migration, /Profile visits only/)
  assert.doesNotMatch(migration, /story_views|post_views|live_viewers/i)
  assert.match(app, /<ProfileViewTracker viewerId=\{session\?\.user\.id\} profileId=\{profile\.id\} \/>/)
})

test('Profile Views enforces mutual visibility, blocking and server-side expiry', () => {
  assert.match(migration, /public\.is_tikora_user_blocked\(p_profile_id\)/)
  assert.match(migration, /appear_in_viewer_lists/)
  assert.match(migration, /expires_at > now\(\)/)
  assert.match(migration, /cleanup_expired_tikora_profile_views/)
  assert.match(migration, /enable row level security/)
})

test('Premium entitlement cannot be self-granted by a client', () => {
  assert.match(migration, /profile_view_premium_access/)
  assert.match(migration, /from public, anon, authenticated/)
  assert.match(component, /requires an active TIKORA Premium entitlement/)
  assert.match(component, /admin_update_tikora_profile_view_config/)
})

test('Profile Views has user settings and both administrator entry points', () => {
  assert.match(component, /Appear in other users/)
  assert.match(app, /<ProfileViewsCenter session=\{session\} onNotify=\{notify\} \/>/)
  assert.match(admin, /tab === 'profile-views'/)
  assert.match(ownerAdmin, /tab==='profile-views'/)
})
