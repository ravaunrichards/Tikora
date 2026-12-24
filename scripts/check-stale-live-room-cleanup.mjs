import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const edge = readFileSync('supabase/functions/cleanup-stale-live-rooms/index.ts', 'utf8')
const meetwaveEdge = readFileSync('supabase/functions/cleanup-stale-meetwave-rooms/index.ts', 'utf8')
const tokenEdge = readFileSync('supabase/functions/livekit-token/index.ts', 'utf8')
const migration = readFileSync('supabase/migrations/20261219135912_073_live_room_automatic_cleanup.sql', 'utf8')
const schedulerMigration = readFileSync('supabase/migrations/20261220081500_084_cleanup_private_header.sql', 'utf8')
const heartbeatMigration = readFileSync('supabase/migrations/20261223173100_171_live_room_host_heartbeat_rpc.sql', 'utf8')

assert.match(edge, /HOST_ABSENCE_GRACE_MS = 10 \* 60 \* 1000/)
assert.match(edge, /verify_tikora_live_room_cleanup_secret/)
assert.match(edge, /livekit\.listRooms\(\)/)
assert.match(edge, /livekit\.listParticipants\(room\.room_name\)/)
assert.match(edge, /connectedParticipants\.length > 0/)
assert.match(edge, /Preserving Tikora LIVE room while participants remain connected/)
assert.match(edge, /livekit\.deleteRoom\(room\.room_name\)/)
assert.match(edge, /status: 'ended', ended_at:/)
assert.match(edge, /Do not end a database room on an uncertain provider response/)
assert.match(edge, /LiveKit may remove an empty room as soon as its last participant drops/)
assert.match(edge, /let providerRoomExists = providerRoomNames\.has\(room\.room_name\)/)
assert.match(edge, /function isLiveKitRoomMissing\(error: unknown\)/)
assert.match(edge, /if \(isLiveKitRoomMissing\(error\)\) \{[\s\S]*?providerRoomExists = false/)
assert.match(edge, /LiveKit can close the room between listRooms and listParticipants/)
assert.match(edge, /const lastSeen = room\.last_host_seen_at \?\? room\.started_at \?\? room\.created_at/)
assert.match(edge, /absentForMs < HOST_ABSENCE_GRACE_MS/)
assert.match(edge, /livekit_room_missing_after_host_grace/)
assert.doesNotMatch(edge, /let shouldEnd = !providerRoomNames\.has/,
  'A missing LiveKit room must not bypass the ten-minute reconnect grace period.')
assert.match(migration, /last_host_seen_at/)
assert.match(schedulerMigration, /tikora-cleanup-stale-live-rooms/)
assert.match(schedulerMigration, /\* \* \* \* \*/)
assert.match(edge, /request\.headers\.get\('x-tikora-cleanup-token'\)/)
assert.doesNotMatch(edge, /request\.headers\.get\('Authorization'\)/)
assert.match(schedulerMigration, /'x-tikora-cleanup-token'/)
assert.doesNotMatch(schedulerMigration, /'Authorization'/)


assert.match(tokenEdge, /Refresh the host lease before contacting LiveKit/)
assert.match(tokenEdge, /\.rpc\('touch_tikora_live_room_host', \{ p_room_id: room\.id \}\)/)
assert.match(heartbeatMigration, /SECURITY DEFINER/)
assert.match(heartbeatMigration, /host_id = \(select auth\.uid\(\)\)/)
assert.match(heartbeatMigration, /status = 'live'/)
assert.match(heartbeatMigration, /grant execute on function public\.touch_tikora_live_room_host\(uuid\)[\s\S]*?to authenticated/i)
assert.match(tokenEdge, /This LIVE room ended while reconnecting/)
assert.match(edge, /\.eq\('last_host_seen_at', room\.last_host_seen_at\)/)
assert.match(edge, /\.lt\('last_host_seen_at', staleBefore\)/)
assert.match(edge, /if \(!endedRoom\)/)
assert.ok(edge.indexOf(".update({ status: 'ended'") < edge.indexOf('await livekit.deleteRoom(room.room_name)'), 'Database row must be ended before provider room deletion.')

// Privileged Supabase clients must prefer the injected modern secret-key map.
// The legacy service-role environment variable remains a compatibility fallback only.
for (const [name, source] of [['LIVE', edge], ['MeetWave', meetwaveEdge]]) {
  assert.match(source, /function getSupabaseAdminKey\(\)/, `${name} cleanup must centralize admin-key resolution.`)
  assert.match(source, /Deno\.env\.get\(['"]SUPABASE_SECRET_KEYS['"]\)/, `${name} cleanup must read the injected secret-key map.`)
  assert.match(source, /keyMap\.default/, `${name} cleanup must prefer the default secret key.`)
  assert.match(source, /Deno\.env\.get\(['"]SUPABASE_SERVICE_ROLE_KEY['"]\)/, `${name} cleanup must retain legacy compatibility.`)
  assert.match(source, /verify_tikora_live_room_cleanup_secret/, `${name} cleanup must keep its database token verification.`)
  const defaultKeyPosition = source.indexOf('keyMap.default')
  const legacyKeyPosition = source.indexOf('SUPABASE_SERVICE_ROLE_KEY')
  assert.ok(defaultKeyPosition >= 0 && legacyKeyPosition > defaultKeyPosition, `${name} cleanup must use the modern key before the legacy fallback.`)
}
console.log('LIVE and MeetWave cleanup authentication and reconnect-grace checks passed.')
