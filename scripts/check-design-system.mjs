import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const main = readFileSync('src/main.tsx', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/design-system.css', 'utf8')
const wallpaper = readFileSync('src/WallpaperHomeScreen.tsx', 'utf8')
const mediaModule = readFileSync('src/modules/media/index.ts', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

assert.ok(main.includes("import './design-system.css'"), 'Design system stylesheet must load from the application entry point.')
assert.ok(main.includes("import './ui-ux-primitives.css'"), 'Shared UI/UX primitives must load from the application entry point.')
const primitives = readFileSync('src/ui-ux-primitives.css', 'utf8')
for (const primitive of ['.tk-button', '.tk-icon-button', '.tk-field', '.tk-dialog', '.tk-state', '.tk-skeleton', '.tk-empty-state', '.tk-page-heading']) {
  assert.ok(primitives.includes(primitive), 'Missing shared UI/UX primitive: ' + primitive)
}
assert.ok(primitives.includes('prefers-reduced-motion: reduce'), 'UI/UX primitives must respect reduced motion.')
assert.ok(primitives.includes('env(safe-area-inset-bottom)'), 'Mobile dialogs must respect safe-area insets.')
assert.ok(app.includes("WallpaperHomeScreen, applyTikoraSavedAppearance") && app.includes("from './modules/media'"), 'Existing appearance preference module must remain integrated through the media feature boundary.')
assert.ok(mediaModule.includes("export { default as WallpaperHomeScreen, applyTikoraSavedAppearance } from '../../WallpaperHomeScreen'"), 'The media feature facade must preserve the existing appearance preference exports.')
assert.ok(app.includes('applyTikoraSavedAppearance()'), 'The application must apply the saved appearance on startup.')
assert.ok(wallpaper.includes("type Theme = 'dark' | 'amoled' | 'light'"), 'The existing dark, AMOLED and light appearance choices must remain supported.')
assert.ok(wallpaper.includes("window.localStorage.getItem('tikora.wallpaper-home.v1')"), 'The established persisted appearance preference key must remain unchanged.')
assert.ok(wallpaper.includes('document.documentElement.dataset.tikoraTheme = current.theme'), 'The saved theme must be applied to the document root.')
assert.ok(wallpaper.includes('document.documentElement.dataset.tikoraLayout = current.layout'), 'The saved layout density must be applied to the document root.')

for (const token of [
  '--tk-brand-rose', '--tk-brand-violet', '--tk-brand-cyan', '--tk-brand-gold',
  '--tk-space-1', '--tk-space-4', '--tk-space-8', '--tk-radius-lg',
  '--tk-font-body', '--tk-font-display', '--tk-text-primary', '--tk-surface-raised',
  '--tk-border-subtle', '--tk-focus-ring', '--bg', '--panel', '--white', '--text', '--surface', '--border',
]) {
  assert.ok(css.includes(token), 'Missing design token or legacy compatibility alias: ' + token)
}
assert.ok(css.includes('html[data-tikora-theme="light"]'), 'Light appearance token overrides are required.')
assert.ok(css.includes('html[data-tikora-theme="amoled"]'), 'AMOLED appearance token overrides are required.')
assert.ok(css.includes('--text: var(--tk-text-primary)'), 'Admin and infrastructure panels must use the shared semantic text token.')
assert.ok(css.includes('--surface: var(--tk-surface-raised)'), 'Admin and infrastructure panels must use the shared semantic surface token.')
assert.ok(css.includes('--border: var(--tk-border-subtle)'), 'Admin and infrastructure panels must use the shared semantic border token.')
assert.ok(css.includes('html[data-tikora-theme="light"] .sidebar'), 'The application shell must adapt to the saved light appearance.')
assert.ok(css.includes('html[data-tikora-theme="light"] .mobile-nav'), 'Mobile navigation must adapt to the saved light appearance.')
assert.ok(/html\[data-tikora-theme="light"\]\s*:is\([\s\S]*?\.modal-card/.test(css), 'Dialogs must be included in the saved light appearance surface overrides.')
assert.ok(css.includes('@media (pointer: coarse)'), 'Touch-first navigation sizing must be defined.')
assert.ok(css.includes('@keyframes tk-enter') && css.includes('@keyframes tk-pulse'), 'Opt-in platform motion primitives must be available.')
assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Reduced-motion accessibility support is required.')
assert.ok(css.includes(':focus-visible'), 'Keyboard-visible focus indicators are required.')
assert.ok(css.includes('env(safe-area-inset-bottom)'), 'Mobile safe-area spacing is required.')
assert.ok(css.includes('.topbar-actions .create-control-button') && css.includes('.topbar-actions .studio-topbar-icon'), 'Narrow mobile top bar must move secondary shortcuts to the feature directory.')
assert.ok(css.includes('@media (max-width: 680px)'), 'Compact mobile top-bar rules must apply at phone widths.')
assert.ok(app.includes('<button type="button" className="topbar-search" aria-label="Search Tikora and explore creators"'), 'Top-bar search must remain a semantic, named keyboard-accessible button.')
assert.ok(!app.includes('<div className="topbar-search"'), 'Top-bar search must not regress to a non-semantic clickable div.')
assert.ok(styles.includes('.topbar-search') && styles.includes('text-align: left; appearance: none;'), 'Top-bar search button must retain its visual layout.')
assert.ok(styles.includes('min-width: 320px'), 'The application must preserve narrow-screen viewport support.')
assert.ok(styles.includes('.mobile-nav') && styles.includes('.sidebar'), 'Existing responsive navigation must remain intact.')
assert.equal(pkg.scripts?.['check:design-system'], 'node scripts/check-design-system.mjs', 'Regression check must be registered.')

const adminStyles = readFileSync('src/admin-centre.css', 'utf8')
const creatorStyles = readFileSync('src/media-publishing.css', 'utf8')
for (const [name, source] of [['Admin Centre', adminStyles], ['Creator Studio', creatorStyles]]) {
  assert.ok(source.includes('var(--tk-text-primary)'), name + ' must consume semantic text tokens.')
  assert.ok(source.includes('var(--tk-surface-raised)'), name + ' must consume semantic surface tokens.')
  assert.ok(source.includes('var(--tk-border-subtle)'), name + ' must consume semantic border tokens.')
  assert.ok(source.includes('prefers-reduced-motion:reduce'), name + ' transitions must respect reduced motion.')
}
assert.ok(adminStyles.includes('.admin-tabs { flex-wrap: nowrap; overflow-x: auto;'), 'Admin Centre navigation must remain usable on narrow screens.')
assert.ok(creatorStyles.includes('.media-publishing-tabs { border-color: var(--tk-border-subtle); overflow-x: auto;'), 'Creator Studio tabs must remain usable on narrow screens.')


const liveKitStyles = readFileSync('src/livekit-control-centre.css', 'utf8')
const meetWaveStyles = readFileSync('src/meetwave.css', 'utf8')
for (const [name, source] of [['LiveKit Control Centre', liveKitStyles], ['MeetWave', meetWaveStyles]]) {
  assert.ok(source.includes('var(--tk-text-primary)'), name + ' must consume semantic text tokens.')
  assert.ok(source.includes('var(--tk-surface-raised)'), name + ' must consume semantic surface tokens.')
  assert.ok(source.includes('var(--tk-border-subtle)'), name + ' must consume semantic border tokens.')
  assert.ok(source.includes('prefers-reduced-motion:reduce'), name + ' motion must respect reduced-motion preferences.')
}

console.log('Verified: design-system entry integration, persisted dark/light/AMOLED appearance flow, semantic and legacy tokens, focus visibility, reduced motion, safe areas and preserved responsive navigation.')
