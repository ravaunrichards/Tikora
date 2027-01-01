import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const styles = await readFile('src/styles.css', 'utf8')
const app = await readFile('src/App.tsx', 'utf8')
const stage = await readFile('src/TikoraLiveVideoStage.tsx', 'utf8')
const gameWaveStyles = await readFile('src/gamewave.css', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')

for (const snippet of [
  '.live-room-overlay {',
  'height: 100vh;',
  'height: 100dvh;',
  'overflow: hidden;',
  '.room-workspace {',
  'min-width: 0;',
  '.room-stage-area,',
  '.room-stage,',
  '.room-chat {',
  '@media (max-width: 680px)',
  '@media (max-width: 390px)',
  '@media (max-height: 560px)',
  'env(safe-area-inset-bottom, 0px)',
  '.room-chat-messages {',
  'overflow-y: auto;',
  '.livekit-participant-video video,',
  '.livekit-stage-video {',
]) assert.ok(styles.includes(snippet), 'Missing cross-device LIVE viewport rule: ' + snippet)

for (const snippet of [
  '.live-room-overlay.is-gamewave-live .tikora-live-stage {',
  'object-fit: contain;',
  'grid-template-columns: minmax(0, 1fr) !important;',
  '@media (max-width: 900px) and (orientation: landscape)',
  'height: clamp(150px, 56.25vw, 42dvh);',
  'overflow-x: auto;',
  'gamewave-orientation-hint',
]) assert.ok(styles.includes(snippet), 'Missing landscape-first Game LIVE layout rule: ' + snippet)

for (const snippet of [
  'void setTikoraLandscapeMode(true)',
  "'live-room-overlay is-gamewave-live'",
  'onClick={() => void toggleLiveLandscapeMode()}',
  'Landscape gameplay',
]) assert.ok(app.includes(snippet), 'Missing Game LIVE orientation control: ' + snippet)

assert.ok(stage.includes("hostParticipants.length === 1 ? ' is-single-host'"), 'A single gameplay host must use the full-width stage.')
assert.ok(gameWaveStyles.includes('touch-action: pan-y;'), 'GameWave dock must support one-finger vertical scrolling.')
assert.ok(gameWaveStyles.includes('min-height: 44px;'), 'GameWave controls must provide touch-friendly tap targets.')
assert.ok((app.match(/await setTikoraLandscapeMode\(false\)\.catch\(\(\) => false\)/g) ?? []).length >= 2, 'Leaving or ending LIVE must release the screen orientation lock.')

assert.equal(packageJson.scripts['check:live-viewport'], 'node scripts/check-live-viewport.mjs')
assert.ok(workflow.includes('npm run check:live-viewport'), 'CI must execute LIVE viewport regression checks')

console.log('LIVE full-screen viewport rules for desktop, tablet, mobile, short landscape, safe areas and video bounds passed.')
