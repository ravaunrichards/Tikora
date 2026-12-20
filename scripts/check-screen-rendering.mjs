import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync('src/App.tsx', 'utf8')
const main = readFileSync('src/main.tsx', 'utf8')
const boundary = readFileSync('src/ScreenRenderBoundary.tsx', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
const screenType = app.match(/type Screen = (.+)/)?.[1]
assert.ok(screenType, 'Screen union must exist.')
const screens = [...screenType.matchAll(/'([^']+)'/g)].map((match) => match[1])
const registeredMatch = app.match(/const registeredScreens:\\s*readonly Screen\\[\\]\\s*=\\s*\\[([\\s\\S]*?)\\]/)
assert.ok(registeredMatch, 'All destinations must be registered for visible fallback handling.')
const registeredScreens = [...registeredMatch[1].matchAll(/'([^']+)'/g)].map((match) => match[1])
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
assert.ok(app.includes("import ScreenRenderBoundary from './ScreenRenderBoundary'"), 'Screen error boundary must be imported.')
assert.ok(renderer.includes('<ScreenRenderBoundary key={screen} screen={screen}>'), 'Every page must render inside an error boundary.')
for (const required of ['getDerivedStateFromError', 'componentDidCatch', 'This page could not be displayed', 'Return to Home', 'Reload Tikora']) {
  assert.ok(boundary.includes(required), `Missing visible render recovery behavior: ${required}`)
}
for (const required of ['diagnosticId', 'sessionStorage', 'componentDidCatch', 'tikora:render-diagnostics']) {
  assert.ok(main.includes(required), `Root error diagnostics are missing: ${required}`)
}
for (const required of ['if (this.state.hasError) return (', 'This screen couldn\'t be displayed.', 'TIKORA RECOVERY', 'Try again', 'Reload Tikora', 'app-error-screen', 'app-error-card']) {
  assert.ok(main.includes(required), `Root render recovery is missing: ${required}`)
}
assert.ok(!main.includes('if (this.state.hasError) return null'), 'Root render failures must never silently return a blank screen.')
for (const required of ['diagnosticId', 'sessionStorage', 'this.props.screen', 'Try this page again', 'Return to Home']) {
  assert.ok(boundary.includes(required), `Page recovery is missing screen-specific diagnostics/retry behavior: ${required}`)
}
const styles = readFileSync('src/styles.css', 'utf8')
assert.ok(styles.includes('.app-error-screen') && styles.includes('.app-error-card') && styles.includes('.app-error-actions') && styles.includes('.screen-render-fallback-actions'), 'Root and page recovery actions must have responsive layout styles.')
assert.ok(styles.includes('.app-error-diagnostic') && styles.includes('.screen-fallback-diagnostic'), 'Diagnostic references must be styled and visible.')
assert.equal(packageJson.scripts['check:screen-rendering'], 'node scripts/check-screen-rendering.mjs')
console.log(`Verified ${screens.length} Tikora destinations have render bindings and page exceptions show a visible recovery screen.`)
