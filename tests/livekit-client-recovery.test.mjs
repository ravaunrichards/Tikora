import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const stage = readFileSync(new URL('../src/TikoraLiveVideoStage.tsx', import.meta.url), 'utf8')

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
