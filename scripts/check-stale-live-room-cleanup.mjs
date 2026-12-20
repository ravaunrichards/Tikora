import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const edge = readFileSync('supabase/functions/cleanup-stale-live-rooms/index.ts', 'utf8')
const migration = readFileSync('supabase/migrations/20261220081500_tikora_cleanup_private_header.sql', 'utf8')

assert.match(edge, /HOST_ABSENCE_GRACE_MS = 5 \* 60 \* 1000/)
assert.match(edge, /verify_tikora_live_room_cleanup_secret/)
assert.match(edge, /livekit\.listRooms\(\)/)
assert.match(edge, /livekit\.listParticipants\(room\.room_name\)/)
assert.match(edge, /livekit\.deleteRoom\(room\.room_name\)/)
assert.match(edge, /status: 'ended', ended_at:/)
assert.match(edge, /Do not end a database room on an uncertain provider response/)
assert.match(edge, /LiveKit may remove an empty room as soon as its last participant drops/)
assert.match(edge, /const providerRoomExists = providerRoomNames\.has\(room\.room_name\)/)
assert.match(edge, /const lastSeen = room\.last_host_seen_at \?\? room\.started_at \?\? room\.created_at/)
assert.match(edge, /absentForMs < HOST_ABSENCE_GRACE_MS/)
assert.match(edge, /livekit_room_missing_after_host_grace/)
assert.doesNotMatch(edge, /let shouldEnd = !providerRoomNames\.has/,
  'A missing LiveKit room must not bypass the five-minute reconnect grace period.')
assert.match(migration, /last_host_seen_at/)
assert.match(migration, /tikora-cleanup-stale-live-rooms/)
assert.match(migration, /\* \* \* \* \*/)
assert.match(edge, /request\.headers\.get\('x-tikora-cleanup-token'\)/)
assert.doesNotMatch(edge, /request\.headers\.get\('Authorization'\)/)
assert.match(migration, /'x-tikora-cleanup-token'/)
assert.doesNotMatch(migration, /'Authorization'/)
console.log('Automatic stale LIVE room cleanup and reconnect-grace checks passed.')
