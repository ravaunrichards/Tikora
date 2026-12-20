import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const main = readFileSync('src/main.tsx', 'utf8')
const css = readFileSync('src/design-system.css', 'utf8')
const wallpaper = readFileSync('src/WallpaperHomeScreen.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

assert.ok(main.includes("import './design-system.css'"), 'Design system stylesheet must be loaded by the app entry point.')
for (const token of ['--tk-brand-rose', '--tk-space-1', '--tk-radius-lg', '--tk-text-primary', '--tk-surface-raised', '--tk-focus-ring']) {
  assert.ok(css.includes(token), 'Missing design token: ' + token)
}
for (const theme of ['dark', 'light', 'amoled']) {
  assert.ok(wallpaper.includes("theme: '" + theme + "'") || css.includes('data-tikora-theme="' + theme + '"'), 'Theme support is missing: ' + theme)
}
assert.ok(wallpaper.includes('applyTikoraSavedAppearance') && wallpaper.includes('data.tikoraTheme'), 'Existing persisted appearance settings must remain the source of theme selection.')
assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Reduced-motion accessibility support is required.')
assert.ok(css.includes(':focus-visible'), 'Keyboard-visible focus indicators are required.')
assert.ok(css.includes('env(safe-area-inset-bottom)'), 'Mobile safe-area spacing is required.')
assert.ok(styles.includes('.mobile-nav') && styles.includes('.sidebar'), 'Existing responsive navigation must remain intact.')
assert.equal(pkg.scripts['check:design-system'], 'node scripts/check-design-system.mjs')
console.log('Verified: semantic design tokens, existing dark/light/AMOLED appearance integration, keyboard focus, reduced motion, safe areas and responsive navigation.')
