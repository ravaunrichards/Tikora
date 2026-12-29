import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync('src/App.tsx', 'utf8')
const main = readFileSync('src/main.tsx', 'utf8')
const boundary = readFileSync('src/ScreenRenderBoundary.tsx', 'utf8')
const rootRecovery = readFileSync('src/RootErrorRecovery.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
const screenType = app.match(/type Screen = (.+)/)?.[1]
assert.ok(screenType, 'Screen union must exist.')
const screens = [...screenType.matchAll(/'([^']+)'/g)].map((match) => match[1])
const registeredStart = app.indexOf('const registeredScreens')
const registeredAssignment = app.indexOf('= [', registeredStart)
const registeredOpen = app.indexOf('[', registeredAssignment)
const registeredClose = app.indexOf(']', registeredOpen)
assert.ok(registeredStart >= 0 && registeredAssignment >= 0 && registeredOpen >= 0 && registeredClose > registeredOpen, 'All destinations must be registered.')
const registeredScreens = [...app.slice(registeredOpen + 1, registeredClose).matchAll(/'([^']+)'/g)].map((match) => match[1])
assert.deepEqual([...registeredScreens].sort(), [...screens].sort(), 'Every declared screen must be registered.')
const mainOpenings = ['<main className="main-content">', '<main className="main-content" ref={mainContentRef}>']
const mainOpening = mainOpenings.map((value) => ({ value, index: app.indexOf(value) })).find((entry) => entry.index >= 0)
const start = mainOpening?.index ?? -1
let end = -1
let mainDepth = 0
const mainTags = /<\\/?main\\b[^>]*>/g
mainTags.lastIndex = start
for (const match of app.slice(start).matchAll(mainTags)) {
  const isClosing = match[0].startsWith('</')
  mainDepth += isClosing ? -1 : 1
  if (mainDepth === 0) {
    end = start + match.index + match[0].length
    break
  }
}
assert.ok(start >= 0 && end > start, 'Main page renderer must exist.')
const renderer = app.slice(start, end)
for (const screen of screens) {
  assert.ok(renderer.includes("screen === '" + screen + "'") || renderer.includes("open={screen === '" + screen + "'}"), 'Screen "' + screen + '" must have a renderer.')
}
assert.ok(main.includes('class AppErrorBoundary') && main.includes('<AppErrorBoundary><TikoraAppRoot /></AppErrorBoundary>'), 'Account-aware application root must be protected by the root error boundary.')
assert.ok(main.includes('function TikoraAppRoot()') && main.includes('void accountRevision') && main.includes('return <App />'), 'App must stay mounted while the root observes account changes in place.')
assert.ok(main.includes("window.addEventListener('tikora:account-changed', handleAccountChange)"), 'Root must listen for active-account changes.')
assert.ok(!main.includes('return <App key={accountRevision} />'), 'Account changes must not remount the root App and discard its auth subscription.')
assert.ok(main.includes('getDerivedStateFromError') && main.includes('return this.props.children'), 'Root error boundary must continue wrapping the account-aware app.')
assert.ok(main.includes("import RootErrorRecovery from './RootErrorRecovery'"), 'Root boundary must delegate recovery handling.')
assert.ok(app.includes('screen="LIVE room"') && app.includes('onExit={() => activeRoom.isMine ? void endCurrentLive() : void leaveCurrentLive()}'), 'LIVE room must retain a safe exit action.')
assert.ok(!/screen="LIVE room"[\s\S]{0,500}fallback=/.test(app), 'The outer LIVE boundary must use its dedicated in-room fallback instead of the legacy controls-only fallback.')
assert.ok(boundary.includes('LIVE display stopped rendering.') && boundary.includes('Retry LIVE display'), 'LIVE render errors must show a visible in-room recovery message and retry action.')
assert.ok(boundary.includes('this.props.onExit'), 'LIVE recovery must retain the safe leave/end action.')
assert.ok(boundary.includes('tikora:render-diagnostics') && boundary.includes('componentDidCatch'), 'Screen failures must remain diagnosable privately.')
assert.ok(!boundary.includes('Try this page again') && !boundary.includes('This page could not be displayed'), 'Non-LIVE screen boundaries must not show the removed legacy full-screen recovery panel.')
assert.ok(rootRecovery.includes('app-render-fallback-card') && rootRecovery.includes('Try to restore Tikora') && rootRecovery.includes('Reload Tikora'), 'Root-level failures must show visible retry and reload recovery.')
assert.ok(!/return\s+null\s*;?/.test(rootRecovery), 'Root-level failures must not silently render a blank screen.')
assert.ok(renderer.includes('<ScreenRenderBoundary key={screen} screen={screen}>'), 'Every page must render inside an error boundary.')
assert.ok(styles.includes('.live-screen-fallback') && styles.includes('.live-room-overlay > .live-screen-fallback'), 'LIVE fallback must fill the room rather than collapse to a small control strip.')
assert.equal(packageJson.scripts['check:screen-rendering'], 'node scripts/check-screen-rendering.mjs')
console.log('Verified ' + screens.length + ' destinations, safe exits, visible LIVE/root recovery and private diagnostics.')
