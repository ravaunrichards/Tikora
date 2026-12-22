import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync('src/App.tsx', 'utf8')
const main = readFileSync('src/main.tsx', 'utf8')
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
assert.ok(main.includes('if (this.state.hasError)') && main.includes('Tikora could not render this screen.') && main.includes('Diagnostic ID:'), 'Uncaught root render failures must show a minimal diagnostic fallback instead of a blank screen.')
assert.ok(!main.includes('TIKORA RECOVERY'), 'The removed full-screen root recovery overlay must stay absent.')
assert.ok(app.includes('screen="LIVE room"') && app.includes('onExit={() => activeRoom.isMine ? void endCurrentLive() : void leaveCurrentLive()}'), 'The LIVE room overlay must have its own recovery boundary and safe exit action.')
assert.ok(boundary.includes('this.props.onExit') && boundary.includes('this.props.exitLabel'), 'LIVE render failures must retain a safe leave/end action.')
assert.ok(app.includes("import ScreenRenderBoundary from './ScreenRenderBoundary'"), 'Screen error boundary must be imported.')
assert.ok(renderer.includes('<ScreenRenderBoundary key={screen} screen={screen}>'), 'Every page must render inside an error boundary.')
for (const required of ['getDerivedStateFromError', 'componentDidCatch', 'Return to Home']) {
  assert.ok(boundary.includes(required), `Missing visible page recovery behavior: ${required}`)
}
for (const required of ['diagnosticId', 'sessionStorage', 'componentDidCatch', 'tikora:render-diagnostics']) {
  assert.ok(main.includes(required), `Root error diagnostics are missing: ${required}`)
}
for (const required of ['diagnosticId', 'sessionStorage', 'this.props.screen', 'tikora:render-diagnostics']) {
  assert.ok(boundary.includes(required), `Page diagnostics are missing: ${required}`)
}
for (const removed of ['TIKORA DISPLAY RECOVERY', 'Try this page again', 'Reload Tikora', 'This page could not be displayed']) {
  assert.ok(!boundary.includes(removed), `Removed recovery UI must stay absent: ${removed}`)
}
const styles = readFileSync('src/styles.css', 'utf8')
assert.ok(styles.includes('.screen-render-fallback-actions') && styles.includes('.screen-fallback-diagnostic'), 'Page-level recovery actions must have responsive layout styles.')
assert.equal(packageJson.scripts['check:screen-rendering'], 'node scripts/check-screen-rendering.mjs')
console.log(`Verified ${screens.length} Tikora destinations have page recovery and root render failures display retryable diagnostics.`)
