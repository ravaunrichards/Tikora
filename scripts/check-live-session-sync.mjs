import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8')
const app = await read('src/App.tsx')
const token = await read('supabase/functions/livekit-token/index.ts')

// The canonical room insert is nested after the cross-frontend active-room lookup.\nconst insertStart = app.indexOf(".from('live_rooms')\n          .insert({")
assert.ok(insertStart >= 0, 'LIVE startup must create its canonical database room row.')
const insertEnd = app.indexOf("        .select(roomFields)", insertStart)
assert.ok(insertEnd > insertStart, 'LIVE room insert must return its canonical ID and room name.')
const insertBlock = app.slice(insertStart, insertEnd)
assert.match(insertBlock, /status:\s*'scheduled'/, 'A room must remain private/initializing until media is ready.')
assert.match(insertBlock, /started_at:\s*null/, 'A not-yet-live room must not receive a broadcast start timestamp.')

const mediaReady = app.indexOf('await enableTikoraPublisherMedia(room, roomMode, roomQuality, {}, diagnosticContext)')
const activate = app.indexOf(".update({ status: 'live', started_at: activatedAt })")
const roomStatePublish = app.indexOf('setLiveKitRoom(connectedRoom)', activate)
const activeRoomPublish = app.indexOf('setActiveRoom({', activate)
assert.ok(mediaReady > insertStart && activate > mediaReady, 'Database activation must happen after LiveKit and publisher media initialization.')
assert.ok(activate < roomStatePublish && activate < activeRoomPublish, 'The UI must not publish an active room before the database confirms activation.')
const activationBlock = app.slice(activate, roomStatePublish)
assert.ok(activationBlock.includes(".eq('host_id', liveUser.id)"), 'Only the authenticated host may activate their room.')
assert.ok(activationBlock.includes(".eq('status', 'scheduled')"), 'Activation must be a guarded scheduled-to-live transition.')
assert.ok(activationBlock.includes('.select(\'id\')') && activationBlock.includes('.maybeSingle()'), 'The UI must verify the activation update affected a row.')
assert.ok(activationBlock.includes("activationError.code === '23505'") && activationBlock.includes('=== 409') && activationBlock.includes('live_rooms_one_live_room_per_host_idx'), 'Activation must recover from PostgreSQL unique violations and PostgREST HTTP 409 conflicts across frontends.')

assert.ok(token.includes('const hostMayInitialize = room.status === \'scheduled\' && isHost && body.canPublish === true'), 'Only the host may obtain an initial publisher token for a scheduled room.')
assert.ok(token.includes("if (room.status !== 'live' && !hostMayInitialize)"), 'All non-host joins must wait until the room is live.')
assert.ok(token.includes("room.status === 'scheduled'"), 'The token service must explicitly recognize the initialization state.')

const directoryQuery = app.slice(app.indexOf("from('live_rooms')"), app.indexOf("from('live_rooms')") + 1200)
assert.ok(directoryQuery.includes(".eq('status', 'live')"), 'Public LIVE discovery must only return confirmed live rooms.')
assert.ok(app.includes(".channel('tikora-public-live-room-directory')"), 'Public LIVE discovery must subscribe to canonical database changes.')
assert.ok(app.includes(".on('postgres_changes', { event: '*', schema: 'public', table: 'live_rooms' }"), 'Database room changes must refresh the public LIVE directory.')
assert.ok(app.includes("update({ status: 'ended', ended_at: new Date().toISOString() })"), 'Failed startup must mark its provisional room ended.')

console.log('LIVE session lifecycle synchronization checks passed: scheduled → connected media → database live → synchronized discovery; failed startup → ended.')
