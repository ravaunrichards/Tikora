import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, stage, css] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/TikoraLiveVideoStage.tsx', 'utf8'),
  readFile('src/styles.css', 'utf8'),
])

test('LIVE battles use a fixed five-minute duration without a host-facing duration selector', () => {
  assert.match(app, /p_duration_seconds:\s*300/)
  assert.doesNotMatch(app, /battleDurationSeconds|setBattleDurationSeconds/)
  assert.doesNotMatch(app, /aria-label="Battle duration"|<option value="180">3 min|<option value="600">10 min|<option value="900">15 min/)
  assert.match(app, /aria-label="Match format"/, 'Match format remains selectable in Co-Host setup')
  const coHostModal = app.slice(app.indexOf('{coHostOpen &&'), app.indexOf('{commentsOpen &&'))
  const roomControlsStart = app.indexOf('<div className="room-control-bar">')
  const roomChatStart = app.indexOf('<aside className={gameWaveChatVisible', roomControlsStart)
  assert.notEqual(roomControlsStart, -1, 'LIVE room controls must be present')
  assert.notEqual(roomChatStart, -1, 'LIVE chat panel must follow room controls')
  const roomControls = app.slice(roomControlsStart, roomChatStart)
  assert.match(coHostModal, /LIVE match ·/)
  assert.match(coHostModal, /Team 2v2/)
  assert.match(coHostModal, /Individual · Default/)
  assert.match(coHostModal, /Start .* Match/)
  assert.match(coHostModal, /battleType === 'team'/)
  assert.match(coHostModal, /Match duration · 5 minutes/)
  assert.match(coHostModal, /four open host request slots|Open host request slot/)
  assert.doesNotMatch(roomControls, /room-battle-launch|Battle type|Start .* Battle/)
  assert.match(app, /p_duration_seconds:\s*300/)
})

test('Multi-Guest stage exposes an accessible expand/collapse control', () => {
  assert.match(stage, /guestStageExpanded/)
  assert.match(stage, /aria-expanded=\{guestStageExpanded\}/)
  assert.match(stage, /Expand guest layout and full LIVE workspace/)
  assert.match(stage, /Collapse guest layout and full LIVE workspace/)
  assert.match(app, /event\.key === 'Escape'/)
  assert.doesNotMatch(stage, /is-expanded/)
  assert.match(app, /is-guest-stage-expanded/)
  assert.match(css, /\.room-workspace\.is-guest-stage-expanded\s*\{/)
  assert.match(css, /\.room-workspace\.is-guest-stage-expanded > \.room-chat/)
  assert.match(css, /\.room-workspace\.is-guest-stage-expanded \.room-control-bar/)
  assert.doesNotMatch(css, /\.tikora-live-guest-stage\.is-expanded\s*\{/)
  assert.match(css, /\.tikora-live-guest-expand\s*\{/)
})

console.log('Fixed five-minute LIVE battles and guest-stage expand/collapse contract passed.')

test('Fluid Panel guest seats stay above the lower host ribbon with clear spacing', () => {
  assert.match(css, /Fluid Panel: keep guest overlays in the upper-right and clear the host ribbon below/)
  assert.match(css, /data-layout="Fluid Panel"\] \.tikora-live-guest-grid\s*\{[^}]*padding:\s*10px 10px 16px/s)
  assert.match(css, /data-layout="Fluid Panel"\] \.tikora-live-guest-grid > \.tikora-live-video-tile:nth-child\(2\)[\s\S]*?grid-area:\s*1 \/ 2 \/ 2 \/ 3/)
  assert.match(css, /data-layout="Fluid Panel"\] \.tikora-live-guest-grid > \.tikora-live-video-tile:nth-child\(3\)[\s\S]*?grid-area:\s*2 \/ 2 \/ 3 \/ 3/)
})
