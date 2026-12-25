import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')
const gamewaveNative = await readFile('src/lib/gamewave-native.ts', 'utf8')
const tokenFunction = await readFile('supabase/functions/livekit-token/index.ts', 'utf8')
const livekitShared = await readFile('supabase/functions/_shared/livekit.ts', 'utf8')
const meetwave = await readFile('supabase/functions/meetwave-api/index.ts', 'utf8')
const diagnostics = await readFile('src/lib/system-diagnostics.ts', 'utf8')
const diagnosticsEdge = await readFile('supabase/functions/system-diagnostics/index.ts', 'utf8')
const api = await readFile('src/lib/api.ts', 'utf8')

const requiredAppSnippets = [
  "label: 'Video + Audio'",
  "label: 'Audio only'",
  "label: 'Game livestream'",
  'enableTikoraPublisherMedia(room, roomMode, roomQuality, {}, diagnosticContext)',
  'enableTikoraPublisherMedia(recoveredRoom, roomMode, roomQuality, {}, diagnosticContext)',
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
assert.ok(app.includes("const roomFields = 'id, room_name, title, mode, audience, multi_guest_layout, cohost_format, cohost_enabled, video_quality, comments_enabled, replay_enabled, gifts_enabled, started_at'"), 'Go Live must look up an existing host room before creating a new room')
assert.ok(app.includes(".eq('host_id', liveUser.id)\n        .eq('status', 'live')\n        .maybeSingle()"), 'Go Live must reuse the host active room across frontend deployments')
assert.ok(app.includes('const activationConflict = Boolean(activationError && (') && app.includes("activationError.code === '23505'") && app.includes("Number((activationError as unknown as { status?: unknown }).status) === 409") && app.includes('if (activationConflict)'), 'Concurrent frontend Go Live attempts must recover from PostgreSQL duplicate-key, HTTP 409, and missing-row activation races')
assert.ok(app.includes('redundantRoomCleanupError'), 'The losing concurrent start attempt must retire its unused scheduled room')
assert.ok(app.includes('You are back in your existing LIVE.'), 'Rejoining an active room must restore the same broadcast experience')
assert.ok(diagnostics.includes("| 'database_room_reused'") && diagnostics.includes("| 'live_room_activation_race'"), 'LIVE room reuse diagnostic events must be part of the typed event contract')
assert.ok(diagnosticsEdge.includes("'database_room_reused'") && diagnosticsEdge.includes("'live_room_activation_race'"), 'The diagnostics Edge Function must accept LIVE room reuse lifecycle events')
assert.ok(app.includes('Recording is an optional sidecar'), 'Recording startup must not be allowed to tear down a live broadcast')
assert.ok(app.includes('void startLiveRecording(roomRecord.id).catch'), 'Recording startup must be isolated from the Go Live success path')

const requiredMediaSnippets = [
  'setMicrophoneEnabled(true,',
  "mode === 'camera'",
  'audio: true',
  "systemAudio: 'include'",
  'getDisplayMedia',
  'startNativeGameWaveCapture',
  'stopNativeGameWaveCapture',
]
for (const snippet of requiredMediaSnippets) {
  assert.ok(livekit.includes(snippet), `LiveKit publisher setup is missing: ${snippet}`)
}
assert.ok(gamewaveNative.includes("Capacitor.getPlatform() === 'android'"), 'Native gameplay capture must be scoped to Android')
assert.ok(gamewaveNative.includes("registerPlugin<GameWaveCapturePlugin>('GameWaveCapture')"), 'Native gameplay capture must use the registered Capacitor plugin')

assert.ok(api.includes('isRetryableLiveKitTokenError'), 'LiveKit token requests must classify transient transport and edge propagation failures')
assert.ok(api.includes("functionName === 'livekit-token'"), 'Automatic retries must be restricted to safe LiveKit token issuance')
assert.ok(api.includes('attempt < 2'), 'LiveKit token recovery must use a bounded retry count')
assert.ok(api.includes('attempt === 0 ? 350 : 900'), 'LiveKit token recovery must use bounded backoff delays')
assert.ok(api.includes('status === 404') && api.includes('status >= 500'), 'Transient not-found, throttling and server failures must be eligible for token retry')
assert.ok(livekit.includes('normalizeTikoraLiveKitUrl'), 'Browser connection must normalize HTTPS LiveKit endpoints to WSS')
assert.ok(livekit.includes('disconnectOnPageLeave: false'), 'LIVE must not be intentionally disconnected by page-leave lifecycle handling')
assert.ok(livekit.includes("endpoint.protocol = 'wss:'"), 'HTTPS LiveKit endpoints must be converted to secure WebSockets')
assert.ok(livekit.includes('Promise<boolean>'), 'Publisher startup must report microphone publishing state')
assert.ok(livekit.includes('withTikoraMediaTimeout'), 'Camera and microphone startup must have a bounded permission/capture wait')
assert.ok(livekit.includes("withTikoraMediaTimeout(cameraStart, 'camera')"), 'Camera capture must not leave Go Live waiting indefinitely')
assert.ok(livekit.includes("withTikoraMediaTimeout(microphoneStart, 'microphone')"), 'Microphone capture must not leave Go Live waiting indefinitely')
assert.ok(livekit.includes("error.name === 'TimeoutError'"), 'Late media permission resolutions must be handled safely')
assert.ok(app.includes('Your video LIVE is running without microphone audio'), 'Video LIVE must remain available when microphone capture is unavailable')
assert.ok(livekit.includes("if (mode === 'audio_only')"), 'Microphone permission must remain mandatory for audio-only broadcasts')
assert.ok(livekit.includes('Continue video/gameplay LIVE without audio'), 'Camera and gameplay LIVE must continue if microphone permission is unavailable')
assert.ok(tokenFunction.includes('getLiveKitProviderConfig()'), 'LIVE token service must use the shared LiveKit configuration')
assert.ok(tokenFunction.includes('createLiveKitRoomService(liveKitConfig)'), 'Publisher token issuance must verify credentials through the shared LiveKit client factory')
assert.ok(livekitShared.includes('liveKitWebSocketUrl'), 'Shared provider config must return a browser-compatible LiveKit WebSocket URL')
assert.ok(livekitShared.includes("endpoint.protocol = 'wss:'"), 'Shared provider config must normalize HTTPS URLs to WSS')
assert.ok(livekitShared.includes('new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret)'), 'Shared provider factory must use the normalized HTTPS server endpoint')
assert.ok(meetwave.includes('getLiveKitProviderConfig()') && meetwave.includes('createLiveKitRoomService(config)'), 'MeetWave must reuse the same LiveKit provider config without sharing meeting rooms')
assert.ok(tokenFunction.includes('LiveKit rejected the configured server credentials'), 'Invalid LiveKit credentials must return an actionable configuration error')
assert.ok(tokenFunction.includes('emptyTimeout: 10 * 60'), 'New LiveKit rooms must retain a ten-minute empty-room reconnect window')
assert.ok(tokenFunction.includes('departureTimeout: 60'), 'New LiveKit rooms must allow a short participant departure grace period')

console.log('LIVE broadcast formats, LiveKit URL normalization and resilient media startup checks passed.')
