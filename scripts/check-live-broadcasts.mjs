import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')
const tokenFunction = await readFile('supabase/functions/livekit-token/index.ts', 'utf8')

const requiredAppSnippets = [
  "label: 'Video + Audio'",
  "label: 'Audio only'",
  "label: 'Game livestream'",
  'enableTikoraPublisherMedia(room, broadcastMode, liveQuality)',
  'const invitedMode = liveModeFromDatabase(roomRecord.mode)',
  'enableTikoraPublisherMedia(room, invitedMode, videoQualityFromDatabase(roomRecord.video_quality))',
  'startTikoraScreenShare(liveKitRoom',
  'Stop sharing',
  ".channel('tikora-public-live-room-directory')",
  ".on('postgres_changes', { event: '*', schema: 'public', table: 'live_rooms' }",
  'setBackendLiveRooms((current) => [directoryRoom, ...current.filter((item) => item.id !== directoryRoom.id)]',
  'setBackendLiveRooms((current) => current.filter((item) => item.id !== currentRoom.id))',
]
for (const snippet of requiredAppSnippets) {
  assert.ok(app.includes(snippet), `App.tsx is missing required LIVE feature wiring: ${snippet}`)
}
assert.ok(!app.includes('setScreenShareEnabled(true'), 'Screen capture must not start before the explicit room-control action')
assert.ok(app.includes('No preview stream was started'), 'A missing LiveKit provider must fail closed instead of opening a fake LIVE room')
assert.ok(app.includes('This reference profile is not a connected Tikora account'), 'Static reference profiles must not open simulated LIVE sessions')
assert.ok(!app.includes('LIVE opened in local preview'), 'LIVE must never report a local preview as a real broadcast')
assert.ok(!app.includes('Co-host invitation saved in local preview'), 'Co-host invitations must be persisted by the server')

const requiredMediaSnippets = [
  'setMicrophoneEnabled(true,',
  "mode === 'camera'",
  'audio: true',
  "systemAudio: 'include'",
  'getDisplayMedia',
  "import { Capacitor } from '@capacitor/core'",
  "Capacitor.getPlatform() === 'android'",
  'Native Android gameplay capture is not enabled in this Tikora build',
]
for (const snippet of requiredMediaSnippets) {
  assert.ok(livekit.includes(snippet), `LiveKit publisher setup is missing: ${snippet}`)
}

assert.ok(livekit.includes('normalizeTikoraLiveKitUrl'), 'Browser connection must normalize HTTPS LiveKit endpoints to WSS')
assert.ok(livekit.includes("endpoint.protocol = 'wss:'"), 'HTTPS LiveKit endpoints must be converted to secure WebSockets')
assert.ok(livekit.includes('Promise<boolean>'), 'Publisher startup must report microphone publishing state')
assert.ok(livekit.includes("if (mode === 'audio_only')"), 'Microphone permission must remain mandatory for audio-only broadcasts')
assert.ok(livekit.includes('Continue video/gameplay LIVE without audio'), 'Camera and gameplay LIVE must continue if microphone permission is unavailable')
assert.ok(tokenFunction.includes('liveKitWebSocketUrl'), 'Token service must return a browser-compatible LiveKit WebSocket URL')
assert.ok(tokenFunction.includes("endpoint.protocol = 'wss:'"), 'Token service must normalize HTTPS URLs to WSS')
assert.ok(tokenFunction.includes('new RoomServiceClient(liveKitHttpUrl(livekitUrlRaw), livekitApiKey, livekitApiSecret)'), 'Publisher token issuance must verify provider credentials against LiveKit using the normalized HTTPS server endpoint')
assert.ok(tokenFunction.includes('LiveKit rejected the configured server credentials'), 'Invalid LiveKit credentials must return an actionable configuration error')

console.log('LIVE broadcast formats, LiveKit URL normalization and resilient media startup checks passed.')
