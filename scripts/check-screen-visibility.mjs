import { readFileSync } from 'node:fs'
function fail(message) { console.error('Screen visibility check failed: ' + message); process.exit(1) }
const main = readFileSync('src/main.tsx', 'utf8')
const boundary = readFileSync('src/ScreenRenderBoundary.tsx', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
if (!main.includes('class AppErrorBoundary') || !main.includes('getDerivedStateFromError')) fail('React root needs a render error boundary.')
if (!main.includes('if (this.state.hasError) return null')) fail('Root boundary must not restore the removed full-screen recovery overlay.')
if (main.includes("This screen couldn't be displayed.") || main.includes('TIKORA RECOVERY') || main.includes('app-error-screen')) fail('Removed root recovery panel must stay absent.')
if (!main.includes('<AppErrorBoundary>') || !main.includes('<App />')) fail('App must be mounted inside the error boundary.')
if (!boundary.includes('This page could not be displayed') || !boundary.includes('Try this page again') || !boundary.includes('Return to Home') || !boundary.includes('Reload Tikora')) fail('Page-level render errors need visible recovery actions.')
const expectedScreens = ['admin','home','for-you','discover','fan-club','live','gifts','league','inbox','profile','studio','notifications','faq','more','settings','screen-time','activity-center','offline-videos','qr-code','business','business-suite','promote','monetization','verification','account-legacy','wallpaper']
if (!app.includes('This page is unavailable') || !app.includes('Return to Home')) fail('Unknown or unauthorized destinations need a visible recovery action.')
for (const screen of expectedScreens) if (!app.includes("'" + screen + "'")) fail('Missing route: ' + screen)
if (!app.includes("screen === 'admin' && !isAdmin")) fail('Unauthorized Admin Centre must not render as an empty panel.')
if (!styles.includes('.screen-fallback')) fail('Page-level recovery UI requires explicit visible styles.')
if (packageJson.scripts?.['check:screen-visibility'] !== 'node scripts/check-screen-visibility.mjs') fail('Regression check is not registered.')
console.log('Verified: root recovery overlay stays removed; page-level and route recovery remain visible.')
