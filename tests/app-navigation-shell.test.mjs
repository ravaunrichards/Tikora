import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const shell = readFileSync(new URL('../src/responsive-shell.css', import.meta.url), 'utf8')

const requiredAppFragments = [
  'const screenHistoryRef = useRef<Screen[]>([])',
  'const setScreen = useCallback((nextScreen: Screen)',
  'screenHistoryRef.current = [...screenHistoryRef.current.slice(-39), currentScreen]',
  'const navigateBack = useCallback(() =>',
  "if (screenHistoryRef.current.length > 0)",
  "const targetScreen: Screen = 'home'",
  'navigateBack()',
  "window.history.replaceState({ ...preservedState, tikoraScreen: screen }, document.title, window.location.href)",
  "const route = (event.state as { tikoraScreen?: unknown } | null)?.tikoraScreen",
  "window.addEventListener('popstate', handlePopState)",
  "window.history.back()",
  "window.history.pushState({ ...preservedState, tikoraScreen: nextScreen }, document.title, window.location.href)",
  'const mainContentRef = useRef<HTMLElement | null>(null)',
  "mainContentRef.current?.scrollTo({ top: 0, left: 0, behavior: 'auto' })",
  "window.scrollTo({ top: 0, left: 0, behavior: 'auto' })",
  'aria-label="TIKORA page navigation"',
  'onClick={navigateBack}',
  "onClick={() => setScreen('home')}",
  "onClick={() => setScreen('more')}",
  "const mobileMoreActive = !(['home', 'for-you', 'discover', 'inbox'] as Screen[]).includes(screen)",
  "screen !== 'home' && !isImmersiveScreen",
]
for (const fragment of requiredAppFragments) assert.ok(app.includes(fragment), 'Missing navigation contract: ' + fragment)
assert.ok(app.includes('<strong>Back</strong>'), 'Immersive navigation should use the same Back label as other pages.')
assert.ok(app.includes('immersive-navigation-dock'), 'Immersive pages must have navigation outside the clipped main content.')
assert.ok(app.includes("id: 'administration',\n                title: 'Administration',"), 'Admin Centre should use a standard expandable sidebar category.')
assert.ok(app.includes("items: [{ id: 'admin', icon: 'admin', label: 'Admin Centre'"), 'Administration category should retain the existing Admin Centre destination.')
assert.ok(!app.includes('admin-nav-item'), 'Admin Centre should not remain a standalone non-dropdown sidebar item.')
assert.ok(shell.includes('.immersive-navigation-dock'), 'Immersive navigation dock styles are missing.')
assert.ok(shell.includes('.app-route-toolbar.is-immersive'), 'Legacy immersive route toolbar CSS may remain for compatibility.')
assert.ok(shell.includes('@media (max-width: 760px)'), 'Mobile route navigation styles are missing.')
assert.ok(shell.includes('touch-action: manipulation'), 'Mobile navigation touch support is missing.')
console.log('Verified shared route navigation, bounded back history, scroll reset on route changes, immersive-page exits and responsive navigation controls.')
