import { readFile } from 'node:fs/promises'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const migrationFiles = readdirSync('supabase/migrations')
const migrationFile = migrationFiles.filter((name) => name.endsWith('_048_livekit_egress_recordings.sql'))
assert.equal(migrationFile.length, 1, `Expected exactly one LiveKit Egress migration; found ${migrationFile.length}`)

const app = await readFile('src/App.tsx', 'utf8')
const databaseTypes = await readFile('src/types/database.types.ts', 'utf8')
const recording = await readFile('supabase/functions/livekit-recording/index.ts', 'utf8')
const webhook = await readFile('supabase/functions/livekit-recording-webhook/index.ts', 'utf8')
const migration = await readFile('supabase/migrations/' + migrationFile[0], 'utf8')
const config = await readFile('supabase/config.toml', 'utf8')
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')
const docs = await readFile('docs/LIVE_STUDIO.md', 'utf8')
const activation = await readFile('docs/PRODUCTION_ACTIVATION.md', 'utf8')

for (const snippet of [
  "functions.invoke('livekit-recording'",
  "from('live_recordings')",
  "createSignedUrl",
  "livekit-recording-webhook",
  "Record LIVE",
]) {
  assert.ok(app.includes(snippet) || recording.includes(snippet), 'Recording integration is missing: ' + snippet)
}

for (const snippet of [
  "startEgress",
  "stopEgress",
  "new FileOutput",
  "new S3Upload",
  "?? 'tikora-replays'",
  "new StartEgressRequest",
  "new TemplateSource",
  "audioOnly: room.mode === 'audio_only'",
  "new Output",
  "forcePathStyle: true",
  "visibility: 'private'",
  "room.host_id !== userId",
  "room.status !== 'live'",
  "if (active && !active.egress_id)",
  "Recording is still starting. Retry the stop request shortly.",
  "recording_active: true",
  "createSignedUrl",
]) assert.ok(recording.includes(snippet), 'Secure recording control is missing: ' + snippet)

for (const snippet of [
  'new WebhookReceiver',
  "receiver.receive(rawBody, authorization)",
  "eq('egress_id', egressInfo.egressId)",
  "status: isComplete ? 'ready' : 'failed'",
  "recording_active: false",
]) assert.ok(webhook.includes(snippet), 'Verified Egress webhook handling is missing: ' + snippet)

for (const snippet of [
  'add column if not exists recording_active boolean not null default false',
  'add column if not exists egress_id',
  "values ('tikora-replays', 'tikora-replays', false, 52428800, array['video/mp4'])",
  'live_recordings_egress_id_uidx',
  'live_recordings_one_processing_per_room_uidx',
  'file_size_bytes',
  'error_message',
]) assert.ok(migration.includes(snippet), 'Recording lifecycle migration is missing: ' + snippet)

assert.ok(config.includes('[functions.livekit-recording]'))
assert.ok(config.includes('[functions.livekit-recording-webhook]'))
assert.ok(workflow.includes('npm run check:live-recordings'))
assert.ok(workflow.includes('supabase/functions/livekit-recording/index.ts'))
assert.ok(activation.includes('LIVEKIT_EGRESS_S3_ACCESS_KEY'))
assert.ok(docs.includes('webhook'))
assert.ok(app.includes('VITE_LIVEKIT_EGRESS_ENABLED'))
assert.ok(databaseTypes.includes('recording_active: boolean'))
assert.ok(databaseTypes.includes('recording_active?: boolean'))
assert.ok(databaseTypes.includes('egress_id: string | null'))
assert.ok(databaseTypes.includes('file_size_bytes: number | null'))
assert.ok(app.includes('recording-indicator'))
assert.ok(app.includes('recordingActive: roomUpdate.recording_active === true'))
console.log('LiveKit Egress recording controls, private playback, signed webhook lifecycle and CI wiring passed.')
