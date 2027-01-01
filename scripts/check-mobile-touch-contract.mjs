import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [touchCss, main, responsiveShell, packageJson, workflow, liveViewportCheck] = await Promise.all([
  readFile('src/mobile-touch-contract.css', 'utf8'),
  readFile('src/main.tsx', 'utf8'),
  readFile('src/responsive-shell.css', 'utf8'),
  readFile('package.json', 'utf8').then(JSON.parse),
  readFile('.github/workflows/ci.yml', 'utf8'),
  readFile('scripts/check-live-viewport.mjs', 'utf8'),
])

assert.ok(main.includes("import './mobile-touch-contract.css'"), 'The touch contract must be loaded by the shared application entry point.')
assert.ok(main.indexOf("import './mobile-touch-contract.css'") > main.indexOf("import './full-page-layout-contract.css'"), 'The touch contract must load after legacy and module CSS.')
for (const selector of ['html,', 'body,', '#root,', '.app-frame,', '.app-main,', '.main-content {']) {
  assert.ok(touchCss.includes(selector), 'Missing native gesture baseline selector: ' + selector)
}
assert.ok(touchCss.includes('touch-action: auto;'), 'The shared shell must preserve browser-native panning.')
assert.ok(!/touch-action\s*:\s*none\s*;/.test(touchCss), 'The touch contract must never disable touch input.')
assert.ok(touchCss.includes('-webkit-overflow-scrolling: touch;'), 'Nested scroll regions need momentum scrolling on supported WebKit browsers.')
for (const selector of ['.room-chat-messages', '.wallet-modal-mini', '.multi-guest-modal', '.studio-tab-bar']) {
  assert.ok(touchCss.includes(selector), 'Missing momentum-scroll coverage for existing scroll region: ' + selector)
}
assert.ok(touchCss.includes('[data-tikora-scroll-axis="y"]'), 'Explicit vertical scrollers must be supported.')
assert.ok(touchCss.includes('touch-action: pan-y pinch-zoom;'), 'Explicit vertical scrollers must preserve vertical pan and zoom.')
assert.ok(touchCss.includes('[data-tikora-scroll-axis="x"]'), 'Explicit horizontal scrollers must be supported.')
assert.ok(touchCss.includes('touch-action: pan-x pinch-zoom;'), 'Explicit horizontal scrollers must preserve horizontal pan and zoom.')
assert.ok(touchCss.includes('min-height: 44px;'), 'Shared touch controls must meet the 44px target baseline.')
assert.ok(responsiveShell.includes('overflow-y: auto;'), 'The mobile navigation drawer must remain vertically scrollable.')
assert.equal(packageJson.scripts['check:mobile-touch'], 'node scripts/check-mobile-touch-contract.mjs')
assert.equal(packageJson.scripts['check:live-viewport'], 'node scripts/check-live-viewport.mjs')
assert.ok(workflow.includes('npm run check:mobile-touch'), 'CI must run the mobile touch contract.')
assert.ok(workflow.includes('npm run check:live-viewport'), 'CI must run the existing LIVE viewport regression guard.')
assert.ok(liveViewportCheck.includes("gameWaveStyles.includes('touch-action: pan-y;')"), 'Existing GameWave dock vertical-scroll regression must remain in the viewport guard.')

console.log('TIKORA mobile touch contract passed: native gestures, axis-specific nested scrolling, momentum scrolling, navigation targets and CI coverage.')
