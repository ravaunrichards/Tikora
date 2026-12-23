import { readFileSync } from 'node:fs'
function fail(message) { console.error('Screen visibility check failed: ' + message); process.exit(1) }
const main = readFileSync('src/main.tsx', 'utf8')
const boundary = readFileSync('src/ScreenRenderBoundary.tsx', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
if (!main.includes('class AppErrorBoundary') || !main.includes('getDerivedStateFromError')) fail('React root needs a render error boundary.')
if (!main.includes("import RootErrorRecovery from './RootErrorRecovery'")) fail('Root boundary must use its isolated recovery handler.')
if (!main.includes('<AppErrorBoundary>') || !main.includes('<App />')) fail('App must be mounted inside the error boundary.')
for (const forbidden of ['This page could not be displayed', 'LIVE could not display this view.', 'TIKORA DISPLAY RECOVERY', 'Try this page again', 'Reload Tikora']) {
  if (boundary.includes(forbidden)) fail('Screen boundaries must not render visible recovery text or retry/reload controls: ' + forbidden)
}
if (!boundary.includes('this.props.onExit') || !boundary.includes('Return to Home')) fail('Page errors must retain a simple safe exit action.')
if (!boundary.includes('tikora:render-diagnostics') || !boundary.includes('componentDidCatch')) fail('Render diagnostics must remain available privately.')
if (!app.includes('screen="LIVE room"') || !app.includes('onExit={() => activeRoom.isMine ? void endCurrentLive() : void leaveCurrentLive()}')) fail('LIVE room render errors must be isolated and provide a safe exit.')
if (!app.includes('live-room-render-fallback') || app.includes('live-room-recovery')) fail('LIVE render errors must not restore the full-screen recovery panel.')
const expectedScreens = ['admin','home','for-you','discover','fan-club','live','gifts','league','inbox','profile','studio','notifications','faq','more','settings','screen-time','activity-center','offline-videos','qr-code','business','business-suite','promote','monetization','verification','account-legacy','wallpaper']
for (const screen of expectedScreens) if (!app.includes("'" + screen + "'")) fail('Missing route: ' + screen)
if (!app.includes("screen === 'admin' && !isAdmin")) fail('Unauthorized Admin Centre must not render as an empty panel.')
if (!styles.includes('.screen-fallback')) fail('Page fallback layout styles are missing.')
if (packageJson.scripts?.['check:screen-visibility'] !== 'node scripts/check-screen-visibility.mjs') fail('Regression check is not registered.')
console.log('Verified: no visible page/LIVE recovery messaging or retry/reload panel; safe exit controls and private diagnostics remain.')
