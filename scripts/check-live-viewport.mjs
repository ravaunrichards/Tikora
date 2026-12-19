import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const styles = await readFile('src/styles.css', 'utf8')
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

assert.equal(packageJson.scripts['check:live-viewport'], 'node scripts/check-live-viewport.mjs')
assert.ok(workflow.includes('npm run check:live-viewport'), 'CI must execute LIVE viewport regression checks')

console.log('LIVE full-screen viewport rules for desktop, tablet, mobile, short landscape, safe areas and video bounds passed.')
