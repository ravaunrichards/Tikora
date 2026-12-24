import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, stage, livekit, token, manager, migration, referenceMap, broadcastFormats] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/TikoraLiveVideoStage.tsx', 'utf8'),
  readFile('src/lib/livekit.ts', 'utf8'),
  readFile('supabase/functions/livekit-token/index.ts', 'utf8'),
  readFile('supabase/functions/manage-live-participant/index.ts', 'utf8'),
  readFile('supabase/migrations/20261220235900_098_Independent_Cohost_Capacity.sql', 'utf8'),
  readFile('docs/LIVE_PARTICIPATION_REFERENCE_MAP.md', 'utf8'),
  readFile('docs/LIVE_BROADCAST_FORMATS.md', 'utf8'),
])

// The product has four explicit independent host compositions.
for (const composition of [
  'Host A vs Host B',
  'Host A, B and C',
  'Host A, B, C and D',
  'Hosts A & B vs C & D',
  "id: 'Duo'",
  "id: 'Trio'",
  "id: 'Squad'",
  "id: 'Team 2v2'",
]) {
  assert.ok(app.includes(composition), 'Missing Co-Host composition: ' + composition)
}
assert.ok(app.includes("value === 'Duo' ? 2 : value === 'Trio' ? 3 : 4"), 'Co-Host composition must enforce 2/3/4 host maximums')
assert.ok(app.includes("supabase.rpc('send_tikora_cohost_invitation'"), 'Host invitations must use the server-side invitation RPC')
assert.ok(app.includes("supabase.rpc('respond_to_tikora_cohost_invitation'"), 'Accept/reject must use the server-side invitation response RPC')
assert.ok(app.includes("supabase.rpc('set_tikora_cohost_format'"), 'Host layout changes must persist server-side')
assert.ok(app.includes('async function removeCoHost(') && app.includes("functions.invoke('manage-live-participant'"), 'The owner must be able to remove a Co-Host through the authenticated server endpoint')

// Each host is a distinct LiveKit publisher identity with its own remote media tiles.
assert.ok(livekit.includes('identity: authData.user.id') || token.includes('identity: authData.user.id'), 'LiveKit tokens must use the authenticated user identity')
assert.ok(stage.includes('findVideoTrack(room, participant.id, local, mode)'), 'Each host and guest video tile must resolve media by its own participant identity')
assert.ok(app.includes('room.on(RoomEvent.TrackSubscribed, onSubscribed)'), 'Remote video tiles must respond to individual subscribed tracks')
assert.ok(app.includes('room.on(RoomEvent.TrackSubscribed, addTrack)'), 'Remote audio tracks must be attached independently')
assert.ok(app.includes('liveKitRoom.localParticipant.setMicrophoneEnabled(!nextMuted)'), 'Each publisher must control its own microphone')
assert.ok(app.includes('liveKitRoom.localParticipant.setCameraEnabled(true'), 'Each publisher must control its own camera')

// Co-Host stage and Multi-Guest stage must remain distinct even when both are enabled.
assert.ok(stage.includes('const showHostStage = !multiGuestEnabled || coHostSessionActive'), 'Co-Host stage must stay visible when Multi-Guest is enabled')
assert.ok(stage.includes("const guests = participants.filter((participant) => participant.role === 'Guest'"), 'The Multi-Guest grid must contain only guest participants')
assert.ok(!stage.includes('...coHosts,'), 'Co-Hosts must never be mapped into guest-seat arrays')
assert.ok(migration.includes('drop trigger if exists enforce_tikora_cohost_unified_seat_capacity'), 'Co-Host membership must not invoke guest-seat capacity enforcement')
assert.ok(migration.includes('v_active + v_pending >= greatest(v_capacity - 1, 0)'), 'Multi-Guest seats must reserve their primary host position and count guest rows only')
assert.ok(!migration.includes('v_cohosts') && !migration.includes('v_pending_cohosts'), 'Guest capacity must not count active or pending Co-Hosts')
assert.ok(!migration.includes('v_current_hosts + v_pending_invites + v_active_guests + v_pending_guest_invites'), 'Sending a Co-Host invitation must not consume guest seats')

// The LiveKit SDK reconnection lifecycle is visible and roster state is refreshed after recovery.
for (const event of ['RoomEvent.Reconnecting','RoomEvent.Reconnected','RoomEvent.Disconnected','RoomEvent.ParticipantConnected','RoomEvent.ParticipantDisconnected']) {
  assert.ok(app.includes(event), 'Missing LiveKit connection lifecycle handler: ' + event)
}
assert.ok(app.includes('void refreshLiveParticipants(activeRoom.id)'), 'Roster must refresh after media reconnects')
assert.ok(app.includes('Connection interrupted · reconnecting your LIVE media'), 'The LIVE UI must expose reconnecting state')
assert.ok(app.includes('LIVE media disconnected'), 'The LIVE UI must expose disconnected state')
assert.ok(
  stage.includes('setIsParticipantConnected(participantConnected)')
    && stage.includes('findTikoraLiveRemoteParticipant(room, participant.id)')
    && stage.includes("participant.role === 'Guest' ? 'Guest reconnecting…' : 'Host reconnecting…'")
    && stage.includes('room.on(RoomEvent.ParticipantConnected, onTrackChanged)')
    && stage.includes('room.on(RoomEvent.ParticipantDisconnected, onTrackChanged)'),
  'Each active remote host tile must expose participant-level connection loss and recovery'
)

// Server token and removal paths enforce accepted host membership and revoke before disconnecting.
for (const snippet of [
  "from('live_participants')",
  "const isCohost = participant?.role === 'co_host'",
  'publishAuthorized',
]) assert.ok(token.includes(snippet), 'LiveKit publisher token authorization missing: ' + snippet)
assert.ok(manager.includes("role === 'co_host'"), 'Participant manager must identify the Co-Host role')
assert.ok(manager.includes('Database membership is already revoked'), 'Removal must revoke database access before provider disconnect')

for (const phrase of [
  'distinct authenticated participant identity',
  'independent published media tracks',
  'Duo, Trio, Squad and Team 2v2',
  'Co-Host rows and invitations never consume this guest-seat capacity',
]) {
  assert.ok(referenceMap.includes(phrase) || broadcastFormats.includes(phrase), 'Documentation must explain independent Co-Host behavior: ' + phrase)
}

console.log('Phase 7 independent Co-Host layouts, publisher identity, audio/video tracks, host controls, recovery and guest-seat isolation checks passed.')
