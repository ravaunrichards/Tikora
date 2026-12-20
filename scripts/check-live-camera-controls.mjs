import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const livekit = await readFile('src/lib/livekit.ts', 'utf8')
const styles = await readFile('src/styles.css', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')

for (const snippet of [
  'flipTikoraCamera(liveKitRoom)',
  'setTikoraLandscapeMode(!landscapeModeActive)',
  'small>Flip</small>',
  "small>{landscapeModeActive ? 'Portrait' : 'Landscape'}</small>",
  'setLandscapeModeActive(false)',
]) assert.ok(app.includes(snippet), 'Missing LIVE camera control: ' + snippet)

for (const snippet of [
  'room.on(RoomEvent.LocalTrackPublished, onLocalTrackPublished)',
  'room.on(RoomEvent.LocalTrackUnpublished, onLocalTrackUnpublished)',
  'element.autoplay = true',
  'element.playsInline = true',
  'void element.play().catch(() => undefined)',
  'track.detach(element)',
]) assert.ok(app.includes(snippet), 'Missing LIVE video preview lifecycle handling: ' + snippet)

for (const snippet of [
  "element.setAttribute('webkit-playsinline', 'true')",
  'element.autoplay = true',
  'element.playsInline = true',
  'void element.play().catch(() => undefined)',
  "element.classList.add('livekit-stage-video')",
]) assert.ok(app.includes(snippet), 'Missing remote LIVE video playback handling: ' + snippet)

for (const snippet of [
  "device.kind === 'videoinput'",
  'Track.Source.Camera',
  "room.switchActiveDevice('videoinput', nextCamera.deviceId)",
  "orientation.lock('landscape')",
  'orientation.unlock?.()',
]) assert.ok(livekit.includes(snippet), 'Missing camera/orientation implementation: ' + snippet)

for (const snippet of [
  "facingMode: 'user'",
  "publication.source === Track.Source.Camera",
  "cameraTrack.readyState !== 'live'",
]) assert.ok(livekit.includes(snippet), 'Missing LIVE camera capture validation: ' + snippet)

assert.equal(packageJson.scripts['check:live-camera-controls'], 'node scripts/check-live-camera-controls.mjs')
assert.ok(workflow.includes('npm run check:live-camera-controls'), 'CI must execute camera-control regression checks')

const localPreview = app.slice(app.indexOf('function LiveKitLocalPreview({'), app.indexOf('function findRemoteVideoTrack'))
for (const snippet of [
  "reportStatus('playing'",
  "reportStatus('blocked'",
  "element.addEventListener('playing', onPlaying)",
  "element.addEventListener('error', onError)",
  "element.addEventListener('playing', onPlaying)",
  "void element.play().catch((error: unknown)",
  "Camera preview could not start:",
  "Waiting for camera video",
  "role=\"status\"",
  "noVideoTimeout = window.setTimeout(",
  "Tikora is connected, but no camera video track was published.",
  "Tikora attached your camera, but no video frames arrived.",
  "videoHasPlayed = true",
]) assert.ok(localPreview.includes(snippet), 'Missing visible local camera playback diagnostics: ' + snippet)

assert.ok(styles.includes('.livekit-preview-diagnostic {'), 'Missing visible local camera playback diagnostic styling')

console.log('LIVE camera controls and local/remote video playback regression checks passed.')

assert.ok(app.includes("element.addEventListener('loadedmetadata', retryVideoPlayback)"), 'Missing host preview playback recovery: ' + "element.addEventListener('loadedmetadata', retryVideoPlayback)")
assert.ok(app.includes("element.addEventListener('canplay', retryVideoPlayback)"), 'Missing host preview playback recovery: ' + "element.addEventListener('canplay', retryVideoPlayback)")
assert.ok(localPreview.includes('retryVideoPlayback()'), 'Missing host preview playback recovery: retryVideoPlayback()')

for (const snippet of [
  '.livekit-participant-video {',
  'position: absolute;',
  'inset: 0;',
  '.livekit-participant-video video,',
  '.livekit-stage-video {',
  'object-fit: cover;',
]) assert.ok(styles.includes(snippet), 'Missing full-size remote LIVE video display styling: ' + snippet)