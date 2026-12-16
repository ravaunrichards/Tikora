import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')

const requiredAppSnippets = [
  "label: 'Video + Audio'",
  "label: 'Audio only'",
  "label: 'Game livestream'",
  'enableTikoraPublisherMedia(room, broadcastMode, liveQuality)',
  'enableTikoraPublisherMedia(room, liveModeFromDatabase(roomRecord.mode), videoQualityFromDatabase(roomRecord.video_quality))',
  'startTikoraScreenShare(liveKitRoom',
  'Stop sharing',
]
for (const snippet of requiredAppSnippets) {
  assert.ok(app.includes(snippet), `App.tsx is missing required LIVE feature wiring: ${snippet}`)
}
assert.ok(!app.includes('setScreenShareEnabled(true'), 'Screen capture must not start before the explicit room-control action')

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

console.log('LIVE broadcast format, browser gameplay sharing and native Android capability messaging checks passed.')
