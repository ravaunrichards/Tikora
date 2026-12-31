import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('the final full-page contract loads after legacy and responsive styles', async () => {
  const main = await read('../src/main.tsx')
  const responsiveImport = main.indexOf("import './responsive-shell.css'")
  const finalImport = main.indexOf("import './full-page-layout-contract.css'")
  assert.ok(responsiveImport >= 0, 'Responsive shell stylesheet must remain loaded.')
  assert.ok(finalImport > responsiveImport, 'Full-page contract must load after the responsive shell.')
})

test('mobile pages use the complete viewport instead of a sidebar-sized content column', async () => {
  const css = await read('../src/full-page-layout-contract.css')
  assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main\s*\{[^}]*width:\s*100%\s*!important/s)
  assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main\s*\{[^}]*margin:\s*0\s*!important/s)
  assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main > \.main-content\s*\{[^}]*width:\s*100%\s*!important/s)
  assert.doesNotMatch(css, /width:\s*calc\(100vw\s*-\s*clamp\(/)
  assert.doesNotMatch(css, /max-width:\s*calc\(100vw\s*-\s*clamp\(/)
})

test('mobile sidebar stays off-canvas until the user opens navigation', async () => {
  const css = await read('../src/full-page-layout-contract.css')
  assert.match(css, /#tikora-primary-sidebar\s*\{[^}]*display:\s*none\s*!important/s)
  assert.match(css, /#tikora-primary-sidebar\s*\{[^}]*transform:\s*translateX\(-105%\)\s*!important/s)
  assert.match(css, /\.mobile-nav-open\s*>\s*#tikora-primary-sidebar\s*\{[^}]*display:\s*flex\s*!important/s)
  assert.match(css, /\.mobile-nav-open\s*>\s*#tikora-primary-sidebar\s*\{[^}]*transform:\s*translateX\(0\)\s*!important/s)
  assert.match(css, /mobile-nav-open\s*>\s*\.mobile-nav-backdrop/)
})

test('immersive feature routes retain full viewport dimensions', async () => {
  const css = await read('../src/full-page-layout-contract.css')
  assert.match(css, /\.app-frame\.tikora-feature-fullscreen\s*\{[^}]*width:\s*100vw/s)
  assert.match(css, /\.app-frame\.tikora-feature-fullscreen\s*\{[^}]*height:\s*100dvh/s)
  assert.match(css, /\.app-frame\.tikora-feature-fullscreen > \.app-main > \.main-content\s*\{[^}]*width:\s*100%/s)
})
