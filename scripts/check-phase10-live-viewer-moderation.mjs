import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [migration, manager, token, roomPolicies] = await Promise.all([
  readFile(new URL('../supabase/migrations/20261223130000_phase10_live_viewer_moderation.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/functions/manage-live-participant/index.ts', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/functions/livekit-token/index.ts', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261219225029_consolidate_live_room_select_policies.sql', import.meta.url), 'utf8'),
])

// The ban ledger is room-scoped and cannot be read or written directly by client roles.
assert.match(migration, /primary key \(room_id, user_id\)/)
assert.match(migration, /alter table public\.live_room_viewer_bans enable row level security/i)
assert.match(migration, /revoke all on public\.live_room_viewer_bans from public, anon, authenticated/i)
assert.match(migration, /grant all on public\.live_room_viewer_bans to service_role/i)

// Preserve all existing LIVE access rules and add a room-specific ban denial.
assert.match(migration, /not public\.is_tikora_user_blocked\(r\.host_id\)/)
assert.match(migration, /public\.is_tikora_live_room_member\(r\.id\)/)
assert.match(migration, /r\.status = 'live' and r\.audience = 'public'/)
assert.match(migration, /r\.status = 'live' and r\.audience = 'followers'/)
assert.match(migration, /b\.room_id = r\.id[\s\S]*b\.user_id = auth\.uid\(\)/)
assert.match(migration, /grant execute on function public\.can_view_tikora_live_room\(uuid\) to anon, authenticated/i)
assert.match(roomPolicies, /can_view_tikora_live_room\(id\)/)

// Host-only LIVE viewer actions must distinguish a viewer from a co-host or guest.
assert.match(manager, /'remove-viewer' \| 'ban-viewer'/)
assert.match(manager, /if \(!isHost\)[\s\S]{0,120}Only the LIVE host can moderate viewers/)
assert.match(manager, /from\('live_participants'\)[\s\S]{0,250}from\('live_guest_participants'\)/)
assert.match(manager, /A Co-Host or Multi-Guest participant must be removed through participant management/)
assert.match(manager, /listParticipants\(roomName\)/)
assert.match(manager, /from\('live_room_viewer_bans'\)\.upsert/)
assert.match(manager, /revokeTokenTs/)
assert.match(manager, /accessRevoked: true/)
assert.match(manager, /viewerBanned: body\.action === 'ban-viewer'/)

// LiveKit tokens already consult the database authorization function before issuing room access.
assert.match(token, /supabase\\s*\\.from\\('live_rooms'\\)[\\s\\S]{0,220}\\.eq\\('room_name', roomName\\)/,
  'LiveKit room token lookup must use the authenticated Supabase client so room RLS applies')
assert.match(token, /The room row is already subject to the user's RLS audience check/,
  'Token issuance must rely on the authenticated LIVE room audience policy')

console.log('Phase 10 LIVE viewer moderation security and access-control regression checks passed.')
