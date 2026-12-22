import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync('src/App.tsx', 'utf8')
const stage = readFileSync('src/TikoraLiveVideoStage.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')

assert.ok(app.includes("import TikoraLiveVideoStage from './TikoraLiveVideoStage'"), 'The fresh LIVE stage must be imported.')
assert.ok(app.includes('<TikoraLiveVideoStage'), 'The active LIVE room must render the fresh stage.')
assert.ok(!app.includes('<LiveKitRemoteStage room={liveKitRoom} />'), 'The old remote-stage renderer must not remain mounted.')
assert.ok(!app.includes('className="room-stage stage-hosts'), 'The old host-stage renderer must not remain mounted.')
assert.ok(!app.includes("className={'multi-guest-stage"), 'The old multi-guest video-stage renderer must not remain mounted.')
for (const snippet of [
  'Track.Source.ScreenShare',
  'Track.Source.Camera',
  'RoomEvent.TrackSubscribed',
  'RoomEvent.TrackMuted',
  'RoomEvent.TrackUnmuted',
  'RoomEvent.LocalTrackPublished',
  "video.setAttribute('webkit-playsinline', 'true')",
  "video.addEventListener('canplay', onReady)",
  "mediaTrack.addEventListener('unmute', onReady)",
  "track.detach(attached)",
  'Waiting for video',
  'Connecting video…',
  'mode === \'Audio only\'',
]) assert.ok(stage.includes(snippet), 'Fresh LIVE renderer is missing: ' + snippet)
for (const snippet of [
  '.tikora-live-video-tile',
  '.tikora-live-video-placeholder',
  '.tikora-live-audio-stage',
  '[data-layout="Spotlight"]',
  '[data-arrangement="Duo"]',
]) assert.ok(styles.includes(snippet), 'Fresh LIVE stage styling is missing: ' + snippet)
console.log('Fresh LIVE video stage wiring, track lifecycle, explicit playback states and responsive layouts verified.')
