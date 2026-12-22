import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')
const migration = await readFile('supabase/migrations/20261216051032_028_live_studio_room_preferences.sql', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')
const docs = await readFile('docs/LIVE_STUDIO.md', 'utf8')

for (const snippet of [
  "video_quality: liveQuality",
  "comments_enabled: liveCommentsEnabled",
  "replay_enabled: liveReplayEnabled",
  "enableTikoraPublisherMedia(room, broadcastMode, liveQuality, {}, diagnosticContext)",
  "function liveModeFromDatabase(value: string | null | undefined): TikoraLiveMode",
  "function audienceFromDatabase(value: string | null | undefined)",
  "enableTikoraPublisherMedia(room, invitedMode, videoQualityFromDatabase(roomRecord.video_quality))",
  "activeRoom?.commentsEnabled",
  "activeRoom.commentsEnabled === false",
  "Comments are disabled by the host.",
  "room.comments_enabled",
  "room.video_quality",
  "room.replay_enabled",
]) {
  assert.ok(app.includes(snippet), 'Live Studio room settings are not wired: ' + snippet)
}

for (const snippet of [
  "import { Room, RoomEvent, VideoPresets, type LocalTrackPublication } from 'livekit-client'",
  "quality === 'Standard'",
  "VideoPresets.h720.resolution",
  "quality === 'High'",
  "VideoPresets.h1080.resolution",
  "export type TikoraAudioProcessingOptions",
  "noiseSuppression: audioProcessing.noiseSuppression ?? true",
  "echoCancellation: audioProcessing.echoCancellation ?? true",
  "autoGainControl: audioProcessing.autoGainControl ?? true",
]) {
  assert.ok(livekit.includes(snippet), 'LiveKit quality publishing is missing: ' + snippet)
}

for (const snippet of [
  "add column if not exists video_quality",
  "add column if not exists comments_enabled",
  "add column if not exists replay_enabled",
  "r.comments_enabled = true",
]) {
  assert.ok(migration.includes(snippet), 'Live Studio migration is missing: ' + snippet)
}

assert.equal(packageJson.scripts['check:live-studio'], 'node scripts/check-live-studio.mjs')
assert.ok(workflow.includes('npm run check:live-studio'), 'CI must run Live Studio regression checks')
assert.ok(docs.includes('does not start a recording'), 'Replay documentation must not imply Egress is configured')
assert.ok(docs.includes('outgoing LiveKit camera track') || docs.includes('canvas-captured video track'), 'Effects documentation must describe the published camera track')

console.log('Live Studio room preferences, database comment enforcement, and LiveKit camera-quality checks passed.')
