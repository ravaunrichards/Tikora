import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const stage = readFileSync(new URL('../src/TikoraLiveVideoStage.tsx', import.meta.url), 'utf8')
const livekit = readFileSync(new URL('../src/lib/livekit.ts', import.meta.url), 'utf8')
const token = readFileSync(new URL('../supabase/functions/livekit-token/index.ts', import.meta.url), 'utf8')
const manager = readFileSync(new URL('../supabase/functions/manage-live-participant/index.ts', import.meta.url), 'utf8')
const cleanup = readFileSync(new URL('../supabase/functions/cleanup-stale-live-rooms/index.ts', import.meta.url), 'utf8')
const moderationPanel = readFileSync(new URL('../src/LiveViewerModerationPanel.tsx', import.meta.url), 'utf8')

test('unexpected terminal LiveKit disconnect starts bounded automatic recovery', () => {
  assert.match(app, /const onDisconnected = \(reason\?: unknown\) =>/)
  assert.match(app, /const maxAttempts = 8/)
  assert.match(app, /Math\.min\(15_000, 1_000 \* \(2 \*\* attempt\)\)/)
  assert.match(app, /stage: 'terminal_disconnect_recovery'/)
})

test('every automatic retry requests a fresh token for the same room and role', () => {
  assert.match(app, /connectToTikoraRoom\(\{[\s\S]{0,220}roomName: recoveryRoomName,[\s\S]{0,120}canPublish: activeRoom\.canPublish === true/)
  assert.match(app, /Request a fresh, short-lived room token on every retry/)
})

test('intentional Leave or End invalidates in-flight recovery before disconnecting', () => {
  const disconnect = app.slice(app.indexOf('async function disconnectLiveMedia()'), app.indexOf('async function endCurrentLive()'))
  assert.match(disconnect, /liveDisconnectIntentRef\.current = true/)
  assert.match(disconnect, /liveConnectionGenerationRef\.current \+= 1/)
  assert.ok(disconnect.indexOf('liveDisconnectIntentRef.current = true') < disconnect.indexOf('await liveKitRoom.disconnect()'))
  assert.match(app, /liveDisconnectIntentRef\.current\s*\|\|\s*liveRecoveryLockRef\.current/)
})

test('recovery restores publisher media without treating a media permission error as a room failure', () => {
  assert.match(app, /enableTikoraPublisherMedia\([\s\S]{0,300}recoveredRoom/)
  assert.match(app, /mediaRecoveryError = error/)
  assert.match(app, /setLiveKitRoom\(recoveredRoom\)/)
  assert.match(app, /Restart screen sharing from the LIVE controls/)
})

test('new room joins invalidate stale recovery generations for host, co-host, guest and viewer paths', () => {
  const occurrences = app.match(/liveConnectionGenerationRef\.current \+= 1/g) ?? []
  assert.ok(occurrences.length >= 5, 'expected guards for disconnect plus all four room join paths')
  assert.match(app, /roomName: item\.roomName, canPublish: false/)
})


test('terminal disconnect is recorded for Admin Centre correlation', () => {
  assert.match(app, /recordTikoraLiveDiagnostic\('participant_disconnected'/)
  assert.match(app, /disconnectReason: reason \? String\(reason\) : 'UNKNOWN'/)
})

test('old LiveKit transport is closed before replacement connection recovery', () => {
  const handler = app.indexOf('const onDisconnected')
  const disconnect = app.indexOf('await liveKitRoom.disconnect().catch(() => undefined)', handler)
  const freshToken = app.indexOf('recoveredRoom = await connectToTikoraRoom', handler)
  assert.ok(disconnect >= 0 && freshToken > disconnect, 'old room must be disconnected before replacement token/connect')
})

test('host stage renders local LiveKit participant before backend roster hydration', () => {
  assert.match(stage, /room\?\.localParticipant\.identity \|\| localIdentity/)
  assert.match(stage, /const localHostParticipant: StageParticipant \| null = \(isHost \|\| isCoHost\)/)
  assert.match(stage, /\.\.\.\(localHostParticipant \? \[localHostParticipant\] : \[\]\)/)
  assert.match(stage, /local=\{participant\.id === resolvedLocalIdentity\}/)
})

test('LIVE video stage errors show a visible fallback instead of a blank screen', () => {
  assert.match(app, /LIVE video could not be displayed/)
  assert.doesNotMatch(app, /screen="LIVE video stage"[\s\S]{0,180}fallback=\{null\}/)
})

test('each LIVE client connection requests a fresh connection identifier', () => {
  assert.match(livekit, /const connectionId = crypto\.randomUUID\(\)/)
  assert.match(livekit, /body: \{ roomName, canPublish, connectionId \}/)
})

test('broadcast tokens use unique media identities but preserve stable account metadata', () => {
  assert.match(token, /connectionId\?: string/)
  assert.match(token, /mediaSource\?: 'web' \| 'android_screen'/)
  assert.match(token, /const connectionId = body\.connectionId\?\.trim\(\) \|\| crypto\.randomUUID\(\)/)
  assert.match(token, /const participantIdentity = authData\.user\.id \+ '-' \+ connectionId/)
  assert.match(token, /identity: participantIdentity/)
  assert.match(token, /metadata: JSON\.stringify\(\{ role, userId: authData\.user\.id, connectionId, mediaSource \}\)/)
  assert.match(token, /canPublishSources: \[TrackSource\.SCREEN_SHARE\]/, 'Native companion tokens must publish screen-share video only.')
  const callToken = token.slice(token.indexOf('if (callId)'), token.indexOf('const roomName'))
  assert.match(callToken, /identity: authData\.user\.id/, 'Direct-call identities must remain unchanged.')
})

test('LIVE stage and viewer moderation resolve stable account IDs from participant metadata', () => {
  assert.match(livekit, /export function getTikoraLiveParticipantUserId/)
  assert.match(livekit, /export function findTikoraLiveRemoteParticipant/)
  assert.match(stage, /findTikoraLiveRemoteParticipant\(room, identity\)/)
  assert.match(moderationPanel, /getTikoraLiveParticipantUserId\(participant\)/)
  assert.match(moderationPanel, /viewersByUserId/)
  assert.match(stage, /participant\.id !== localIdentity/)
})

test('viewer and co-host removal disconnect every media session for the stable account', () => {
  assert.match(manager, /function participantUserId\(/)
  assert.match(manager, /viewerSessions = connected\.filter\(\(participant\) => participantUserId\(participant\) === participantIdentity\)/)
  assert.match(manager, /viewerSessions\.map\(\(participant\) =>/)
  assert.match(manager, /participantSessions = connected\.filter\(\(participant\) => participantUserId\(participant\) === participantIdentity\)/)
  assert.match(manager, /participantSessions\.map\(\(participant\) =>/)
})

test('stale LIVE-room cleanup recognizes host sessions through stable account metadata', () => {
  assert.match(cleanup, /function participantUserId\(/)
  assert.match(cleanup, /participantUserId\(participant\) === room\.host_id/)
})

test('LiveKit signaling and network quality transitions are captured for timeout diagnosis', () => {
  assert.match(livekit, /RoomEvent\.SignalReconnecting/)
  assert.match(livekit, /RoomEvent\.SignalConnected/)
  assert.match(livekit, /RoomEvent\.ConnectionQualityChanged/)
  assert.match(livekit, /online: typeof navigator !== 'undefined' \? navigator\.onLine : true/)
  assert.match(livekit, /pageVisible: typeof document !== 'undefined'/)
  assert.match(livekit, /connectionQuality: String\(quality\)/)
  assert.match(livekit, /'signal_reconnecting'/)
  assert.match(livekit, /'signal_connected'/)
  assert.match(livekit, /'connection_quality_changed'/)
})

test('Multi-Guest stage uses the unique local media identity for the local tile', () => {
  const guestParticipantIndex = stage.indexOf('orderedGuestStage[index]')
  assert.ok(guestParticipantIndex >= 0, 'Multi-Guest stage must resolve the participant assigned to each seat.')
  const guestTileEnd = stage.indexOf('mode={mode}', guestParticipantIndex)
  assert.ok(guestTileEnd > guestParticipantIndex, 'Multi-Guest seat must render a participant video tile.')
  const guestTile = stage.slice(guestParticipantIndex, guestTileEnd)
  assert.match(guestTile, /local=\{participant\.id === resolvedLocalIdentity\}/)
})
