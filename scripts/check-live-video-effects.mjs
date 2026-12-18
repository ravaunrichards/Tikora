import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')
const docs = await readFile('docs/LIVE_STUDIO.md', 'utf8')

for (const snippet of [
  'canvas.captureStream(30)',
  'context.drawImage(video, 0, 0, width, height)',
  'context.strokeText(text, width / 2, height - 34, width - 48)',
  "participant.unpublishTrack(originalTrack, false)",
  "participant.publishTrack(processedTrack, { source: Track.Source.Camera, name: 'Tikora LIVE effects' })",
  'async stop()',
  'canvasStream.getTracks().forEach((track) => track.stop())',
  "sourceTrack.readyState === 'live'",
]) {
  assert.ok(livekit.includes(snippet), 'Outgoing LIVE video compositor is missing: ' + snippet)
}

assert.equal(
  (app.match(/enableTikoraPublisherMedia\(room,/g) ?? []).length,
  3,
  'Host, Co-Host and Multi-Guest camera publisher entry points must retain shared media setup',
)
assert.ok(app.includes('startTikoraLiveVideoEffects(liveKitRoom, options)'), 'Every active local camera publisher must be eligible for the outgoing effects pipeline')
assert.ok(app.includes("activeRoom.mode !== 'Camera' || cameraOff"), 'Audio-only and disabled-camera states must not start the video compositor')
assert.ok(app.includes('liveVideoEffectsRef.current.update(options)'), 'LIVE effect changes must update the outgoing video compositor')
assert.ok(app.includes('liveVideoEffectsRef.current?.stop()'), 'LIVE disconnect must restore and release the original camera track')
assert.equal(packageJson.scripts['check:live-video-effects'], 'node scripts/check-live-video-effects.mjs')
assert.ok(workflow.includes('npm run check:live-video-effects'), 'CI must run outgoing LIVE video effects regression checks')
assert.ok(docs.includes('outgoing LiveKit camera track'), 'LIVE Studio documentation must describe outgoing effects')
assert.ok(docs.includes('Co-Host or Multi-Guest'), 'LIVE Studio documentation must preserve the distinct publisher paths')

console.log('Outgoing LiveKit camera effects, overlays, publisher coverage and cleanup checks passed.')
