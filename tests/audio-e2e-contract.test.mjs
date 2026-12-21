import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const runner = await read('scripts/test-audio-e2e.mjs')
const pkg = JSON.parse(await read('package.json'))
const workflow = await read('.github/workflows/audio-end-to-end.yml')
test('Phase 17 requires a real approved asset and three isolated identities', () => {
  for (const key of ['TIKORA_E2E_AUDIO_ASSET_ID','TIKORA_E2E_USER_EMAIL','TIKORA_E2E_SECOND_USER_EMAIL','TIKORA_E2E_ADMIN_EMAIL']) assert.ok(runner.includes(key))
  assert.match(runner,/realApprovedAssetRequired:true/)
  assert.match(runner,/identitiesDistinct/)
})
test('API and storage tests verify real bytes, checksum and decoder playback', () => {
  for (const token of ['categories','search','metadata','preferences_get','preferences_set','admin_asset_details','admin_verification_reports']) assert.ok(runner.includes(token))
  assert.match(runner,/audio-asset-access/)
  assert.match(runner,/sha256/)
  assert.match(runner,/ffprobe/)
  assert.match(runner,/ffmpeg/)
  assert.match(runner,/audioResponse\.arrayBuffer/)
})
test('security tests cover anonymous, non-admin, invalid and unknown asset requests', () => {
  assert.match(runner,/anonymous access denied/)
  assert.match(runner,/non-admin cannot read admin verification reports/)
  assert.match(runner,/invalid asset identifier rejected/)
  assert.match(runner,/unknown asset is not disclosed/)
})
test('database preference test verifies persistence and cross-user isolation, then restores state', () => {
  assert.match(runner,/cross-user isolation/)
  assert.match(runner,/secondaryHasSameSelection/)
  assert.match(runner,/preferenceRestore/)
  assert.match(runner,/Original preference could not be restored/)
})
test('desktop and mobile UI tests require actual HTML media playback events', () => {
  assert.match(runner,/desktop browser audio library/)
  assert.match(runner,/mobile browser audio library/)
  assert.match(runner,/Pixel 7/)
  assert.match(runner,/HTMLMediaElement\.prototype\.play/)
  assert.match(runner,/type==='playing'/)
  assert.match(runner,/currentTime>0/)
  assert.match(runner,/Use this sound/)
})
test('event-driven workflows are reported blocked unless dedicated fixtures exist', () => {
  for (const name of ['notification event delivery','messaging event delivery','incoming audio-call delivery','incoming video-call delivery','virtual-gift event delivery','reaction event delivery','LiveKit live-stream audio integration']) assert.ok(runner.includes(name))
  assert.match(runner,/status:'blocked'/)
})
test('E2E command and manual workflow publish an inspectable report', () => {
  assert.equal(pkg.scripts['test:e2e:audio'],'node scripts/test-audio-e2e.mjs')
  assert.match(workflow,/workflow_dispatch/)
  assert.match(workflow,/audio-e2e-report\.json/)
  assert.match(workflow,/playwright install/)
})
