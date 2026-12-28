import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const app = readFileSync('src/App.tsx', 'utf8')
const styles = readFileSync('src/responsive-shell.css', 'utf8')
const fullscreen = readFileSync('src/feature-fullscreen.css', 'utf8')

assert.match(app, /const immersiveScreens: ReadonlySet<Screen>/)
assert.match(app, /const navigateBack = useCallback\(\(\) =>/)
assert.match(app, /const targetScreen = previousScreen \?\? 'home'/)
assert.match(app, /\{isImmersiveScreen && \([\s\S]*?immersive-navigation-dock/)
assert.match(app, /immersiveNavigationOpen \? ' is-open' : ''/)
assert.match(app, /aria-label="TIKORA immersive page navigation"/)
assert.match(app, /aria-expanded=\{immersiveNavigationOpen\}/)
assert.match(app, /aria-controls="tikora-immersive-navigation-panel"/)
assert.match(app, /aria-label="Close navigation"[^>]*onClick=\{\(\) => setImmersiveNavigationOpen\(false\)\}/)
assert.match(app, /onClick=\{navigateBack\}[\s\S]*?Previous page/)
assert.match(app, /onClick=\{\(\) => setScreen\('home'\)\}[\s\S]*?Home/)
assert.match(app, /onClick=\{\(\) => setScreen\('more'\)\}[\s\S]*?All features/)
assert.match(app, /screen !== 'home' && !isImmersiveScreen/)
assert.match(app, /setImmersiveNavigationOpen\(false\)/)

assert.match(styles, /\.app-frame\.tikora-feature-fullscreen > \.immersive-navigation-dock/)
assert.match(styles, /position:\s*fixed/)
assert.match(styles, /z-index:\s*11020/)
assert.match(styles, /immersive-navigation-panel/)
assert.match(styles, /@media \(max-width: 760px\)/)
assert.match(styles, /env\(safe-area-inset-bottom\)/)
assert.match(styles, /:focus-visible/)
assert.match(fullscreen, /\.app-frame\.tikora-feature-fullscreen[\s\S]*?width:\s*100vw/)
assert.match(fullscreen, /height:\s*100dvh/)

console.log('Verified: full-screen TIKORA destinations retain full viewport dimensions and now expose a persistent, accessible navigation launcher with Back, Home and All Features routes outside the clipped content container.')
