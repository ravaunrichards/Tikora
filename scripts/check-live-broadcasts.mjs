import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')

assert.match(app, /label: 'Video \\+ Audio'/, 'Camera mode must be labelled Video + Audio')
assert.match(app, /label: 'Audio only'/, 'Audio-only broadcast mode must remain available')
assert.match(app, /label: 'Game livestream'/, 'Game livestream mode must be visible')
assert.match(app, /enableTikoraPublisherMedia\\(room, broadcastMode\\)/, 'The host must initialize publisher audio/video through the shared helper')
assert.match(app, /enableTikoraPublisherMedia\\(room, roomRecord\\.mode\\)/, 'Co-hosts and guests must use the shared publisher setup')
assert.match(app, /startTikoraScreenShare\\(liveKitRoom/, 'Gameplay capture must start from the explicit room-control action')
assert.match(app, /Stop sharing/, 'Publishers must be able to stop gameplay capture')
assert.doesNotMatch(app, /setScreenShareEnabled\\(true/, 'The React flow must not start screen capture before the explicit action')
assert.match(livekit, /setMicrophoneEnabled\\(true\\)/, 'All publisher modes must publish microphone audio')
assert.match(livekit, /mode === 'camera'/, 'Camera mode must publish video')
assert.match(livekit, /audio: true/, 'Gameplay capture must request optional system audio')
assert.match(livekit, /systemAudio: 'include'/, 'Gameplay capture must request system audio where supported')
assert.match(livekit, /getDisplayMedia/, 'Screen capture support must be detected before calling LiveKit')

console.log('LIVE broadcast format and gameplay-sharing checks passed.')
