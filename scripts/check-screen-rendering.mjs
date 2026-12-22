import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync('src/App.tsx', 'utf8')
const main = readFileSync('src/main.tsx', 'utf8')
const rootRecovery = readFileSync('src/RootErrorRecovery.tsx', 'utf8')
const boundary = readFileSync('src/ScreenRenderBoundary.tsx', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
const screenType = app.match(/type Screen = (.+)/)?.[1]
assert.ok(screenType, 'Screen union must exist.')
const screens = [...screenType.matchAll(/'([^']+)'/g)].map((match) => match[1])
const registeredStart = app.indexOf('const registeredScreens')
const registeredAssignment = app.indexOf('= [', registeredStart)
const registeredOpen = app.indexOf('[', registeredAssignment)
const registeredClose = app.indexOf(']', registeredOpen)
assert.ok(registeredStart >= 0 && registeredAssignment >= 0 && registeredOpen >= 0 && registeredClose > registeredOpen, 'All destinations must be registered for visible fallback handling.')
const registeredScreens = [...app.slice(registeredOpen + 1, registeredClose).matchAll(/'([^']+)'/g)].map((match) => match[1])
assert.deepEqual([...registeredScreens].sort(), [...screens].sort(), 'Every declared screen must be in the registered screen list.')
const start = app.indexOf('<main className="main-content">')
const end = app.indexOf('</main>', start)
assert.ok(start >= 0 && end > start, 'Main page renderer must exist.')
const renderer = app.slice(start, end)
for (const screen of screens) {
  const routeCondition = renderer.includes(`screen === '${screen}'`) || renderer.includes(`open={screen === '${screen}'}`)
  assert.ok(routeCondition, `Screen "${screen}" must have a page renderer or explicit component binding.`)
}
assert.ok(main.includes('class AppErrorBoundary') && main.includes('<AppErrorBoundary><App /></AppErrorBoundary>'), 'The whole application must be protected by a root error boundary.')
assert.ok(main.includes("import RootErrorRecovery from './RootErrorRecovery'") && main.includes('<RootErrorRecovery diagnosticId={this.state.diagnosticId} onRetry={this.retry} />'), 'Root boundary must delegate to the standalone recovery component.')
assert.ok(rootRecovery.includes('): null') && rootRecovery.includes('return null') && !rootRecovery.includes('app-render-fallback') && !rootRecovery.includes('Reload Tikora'), 'Root recovery must not render a full-screen panel or block the app with retry/reload UI.')
assert.ok(!rootRecovery.includes('TIKORA RECOVERY') && !rootRecovery.includes('Diagnostic reference:'), 'Root render failures must not show visible recovery banners or diagnostic references.')
assert.ok(app.includes('screen="LIVE room"') && app.includes('onExit={() => activeRoom.isMine ? void endCurrentLive() : void leaveCurrentLive()}'), 'The LIVE room overlay must have its own error boundary and safe exit action.')
assert.ok(app.includes('live-room-render-fallback') && !app.includes('live-room-recovery'), 'LIVE render failures must not replace the room with the full recovery panel.')
assert.ok(!app.includes('Try this page again') && !app.includes('Reload Tikora'), 'The LIVE fallback must not display retry/reload panel actions.')
assert.ok(boundary.includes('this.props.onExit') && boundary.includes('this.props.exitLabel'), 'Page boundaries must retain safe leave/end controls.')
assert.ok(!boundary.includes('TIKORA DISPLAY RECOVERY') && !boundary.includes('This page could not be displayed'), 'Page boundaries must not show visible recovery messages.')
assert.ok(app.includes("import ScreenRenderBoundary from './ScreenRenderBoundary'"), 'Screen error boundary must be imported.')
assert.ok(renderer.includes('<ScreenRenderBoundary key={screen} screen={screen}>'), 'Every page must render inside an error boundary.')
for (const required of ['getDerivedStateFromError', 'componentDidCatch', 'Return to Home', 'Reload Tikora']) {
  assert.ok(boundary.includes(required), `Missing visible page recovery behavior: ${required}`)
}
for (const required of ['diagnosticId', 'sessionStorage', 'componentDidCatch', 'tikora:render-diagnostics']) {
  assert.ok(main.includes(required), `Root error diagnostics are missing: ${required}`)
}
for (const required of ['diagnosticId', 'sessionStorage', 'this.props.screen', 'Try this page again', 'Return to Home']) {
  assert.ok(boundary.includes(required), `Page recovery is missing screen-specific diagnostics/retry behavior: ${required}`)
}
const styles = readFileSync('src/styles.css', 'utf8')
assert.ok(styles.includes('.live-room-render-fallback') && !styles.includes('.live-room-recovery'), 'LIVE fallback styling must be compact controls only, not a full-screen panel.')
assert.ok(styles.includes('.screen-render-fallback-actions'), 'Page-level safe actions must have responsive layout styles.')
assert.equal(packageJson.scripts['check:screen-rendering'], 'node scripts/check-screen-rendering.mjs')
assert.ok(!app.includes('Your LIVE session remains open. Core microphone, camera, gifts and exit controls are available.'), 'LIVE room must not display the recovery message.')
console.log(`Verified ${screens.length} Tikora destinations retain safe render-error controls without visible recovery messaging.`)
