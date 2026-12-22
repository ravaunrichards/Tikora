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
  'room.on(RoomEvent.LocalTrackPublished, onLocalTrackChanged)',
  'room.on(RoomEvent.LocalTrackUnpublished, onLocalTrackChanged)',
  'video.autoplay = true',
  'video.playsInline = true',
  'void video.play().then(() => {',
  'nextTrack.detach(video)',
]) assert.ok(app.includes(snippet), 'Missing LIVE video preview lifecycle handling: ' + snippet)

for (const snippet of [
  "element.setAttribute('webkit-playsinline', 'true')",
  'element.autoplay = true',
  'video.playsInline = true',
  "video.addEventListener('loadedmetadata', retryPlayback)",
  "video.addEventListener('canplay', retryPlayback)",
  "mediaTrack?.addEventListener('unmute', retryPlayback)",
  'void video.play().catch(() => undefined)',
  "element.classList.add('livekit-stage-video')",
  'container.replaceChildren(element)',
  'track.detach(attachedElement)',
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
  "publication?.track?.mediaStreamTrack",
  "mediaTrack.readyState !== 'live'",
  "participant.setCameraEnabled(true, baseOptions)",
  "deviceId: camera.deviceId",
  "mediaTrack.addEventListener('unmute', onUnmute",
  "if (!cameraStarted)",
]) assert.ok(livekit.includes(snippet), 'Missing resilient LIVE camera capture fallback: ' + snippet)

assert.equal(packageJson.scripts['check:live-camera-controls'], 'node scripts/check-live-camera-controls.mjs')
assert.ok(workflow.includes('npm run check:live-camera-controls'), 'CI must execute camera-control regression checks')

const localPreview = app.slice(app.indexOf('function LiveKitLocalPreview({'), app.indexOf('function findRemoteVideoTrack'))
for (const snippet of [
  'room.on(RoomEvent.LocalTrackPublished, onLocalTrackChanged)',
  'room.on(RoomEvent.LocalTrackUnpublished, onLocalTrackChanged)',
  "video.setAttribute('webkit-playsinline', '')",
  'video.muted = true',
  'video.playsInline = true',
  "video.addEventListener('loadedmetadata', retryPlayback)",
  "video.addEventListener('canplay', retryPlayback)",
  "mediaTrack.addEventListener('unmute', onTrackUnmute)",
  'nextTrack.attach(video)',
  'void video.play().then(() => {',
  "document.addEventListener('visibilitychange', onDocumentVisible)",
  "window.addEventListener('focus', onDocumentVisible)",
]) assert.ok(localPreview.includes(snippet), 'Missing local camera playback recovery: ' + snippet)

assert.ok(!localPreview.includes('livekit-preview-diagnostic'), 'Local preview must never cover the camera with a warning overlay')

console.log('LIVE camera controls and local/remote video playback regression checks passed.')

assert.ok(localPreview.includes("video.addEventListener('loadedmetadata', retryPlayback)"), 'Missing host preview playback recovery: ' + "video.addEventListener('loadedmetadata', retryPlayback)")
assert.ok(localPreview.includes("video.addEventListener('canplay', retryPlayback)"), 'Missing host preview playback recovery: ' + "video.addEventListener('canplay', retryPlayback)")
assert.ok(localPreview.includes('const retryPlayback = () =>'), 'Missing host preview playback retry handler')

for (const snippet of [
  '.livekit-participant-video {',
  'position: absolute;',
  'inset: 0;',
  '.livekit-participant-video video,',
  '.livekit-stage-video {',
  'object-fit: cover;',
]) assert.ok(styles.includes(snippet), 'Missing full-size remote LIVE video display styling: ' + snippet)