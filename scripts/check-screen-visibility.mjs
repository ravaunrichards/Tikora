import { readFileSync } from 'node:fs'
function fail(message) { console.error('Screen visibility check failed: ' + message); process.exit(1) }
const main = readFileSync('src/main.tsx', 'utf8')
const boundary = readFileSync('src/ScreenRenderBoundary.tsx', 'utf8')
const rootRecovery = readFileSync('src/RootErrorRecovery.tsx', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
if (!main.includes('class AppErrorBoundary') || !main.includes('getDerivedStateFromError')) fail('React root needs a render error boundary.')
if (!main.includes("import RootErrorRecovery from './RootErrorRecovery'")) fail('Root boundary must use its isolated recovery handler.')
if (!main.includes('<AppErrorBoundary>') || !main.includes('function TikoraAppRoot()') || !main.includes('<App key={accountRevision} />')) fail('Account-aware App root must be mounted inside the error boundary.')
if (!boundary.includes('LIVE display stopped rendering.') || !boundary.includes('Retry LIVE display')) fail('LIVE render failures must show visible in-room recovery and retry controls.')
if (!boundary.includes('this.props.onExit')) fail('LIVE recovery must retain a safe leave/end action.')
for (const forbidden of ['This page could not be displayed', 'TIKORA DISPLAY RECOVERY', 'Try this page again']) {
  if (boundary.includes(forbidden)) fail('Screen boundaries must not restore the removed generic recovery panel: ' + forbidden)
}
if (!boundary.includes('tikora:render-diagnostics') || !boundary.includes('componentDidCatch')) fail('Render diagnostics must remain available privately.')
if (!rootRecovery.includes('app-render-fallback-card') || !rootRecovery.includes('Try to restore Tikora') || !rootRecovery.includes('Reload Tikora')) fail('Root-level failures must offer a visible retry and reload path.')
if (/return\\s+null\\s*;?/.test(rootRecovery)) fail('Root-level failures must not silently render a blank screen.')
if (!app.includes('screen="LIVE room"') || !app.includes('onExit={() => activeRoom.isMine ? void endCurrentLive() : void leaveCurrentLive()}')) fail('LIVE room render errors must be isolated and provide a safe exit.')
if (/screen="LIVE room"[\\s\\S]{0,500}fallback=/.test(app)) fail('Outer LIVE boundary must not replace room recovery with the old controls-only fallback.')
const expectedScreens = ['admin','home','for-you','discover','fan-club','live','gifts','league','inbox','profile','studio','notifications','faq','more','settings','screen-time','activity-center','offline-videos','qr-code','business','business-suite','promote','monetization','verification','account-legacy','wallpaper']
for (const screen of expectedScreens) if (!app.includes("'" + screen + "'")) fail('Missing route: ' + screen)
if (!app.includes("screen === 'admin' && !isAdmin")) fail('Unauthorized Admin Centre must not render as an empty panel.')
if (!styles.includes('.screen-fallback')) fail('Page fallback layout styles are missing.')
if (!styles.includes('.live-screen-fallback') || !styles.includes('.live-room-overlay > .live-screen-fallback')) fail('LIVE recovery must fill the visible room area.')
if (packageJson.scripts?.['check:screen-visibility'] !== 'node scripts/check-screen-visibility.mjs') fail('Regression check is not registered.')
console.log('Verified visible in-room LIVE recovery, visible root recovery, safe exits and private diagnostics.')
