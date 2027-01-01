import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const main = read('src/main.tsx')
const css = read('src/full-page-layout-contract.css')
const featureCss = read('src/feature-fullscreen.css')

assert.ok(
  main.indexOf("import './full-page-layout-contract.css'") > main.indexOf("import './responsive-shell.css'"),
  'The final full-page contract must load after the responsive shell.',
)
assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main\s*\{[^}]*width:\s*100%\s*!important/s)
assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main\s*\{[^}]*margin:\s*0\s*!important/s)
assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main > \.main-content\s*\{[^}]*width:\s*100%\s*!important/s)
assert.doesNotMatch(css, /width:\s*calc\(100vw\s*-\s*clamp\(/)
assert.doesNotMatch(css, /max-width:\s*calc\(100vw\s*-\s*clamp\(/)
assert.match(css, /#tikora-primary-sidebar\s*\{[^}]*display:\s*none\s*!important/s)
assert.match(css, /#tikora-primary-sidebar\s*\{[^}]*transform:\s*translateX\(-105%\)\s*!important/s)
assert.match(css, /\.mobile-nav-open\s*>\s*#tikora-primary-sidebar\s*\{[^}]*display:\s*flex\s*!important/s)
assert.match(css, /\.mobile-nav-open\s*>\s*#tikora-primary-sidebar\s*\{[^}]*transform:\s*translateX\(0\)\s*!important/s)
assert.match(css, /\.app-frame\.tikora-feature-fullscreen\s*\{[^}]*width:\s*100vw/s)
assert.match(css, /\.app-frame\.tikora-feature-fullscreen\s*\{[^}]*height:\s*100dvh/s)

console.log('Verified the full-width mobile canvas, off-canvas navigation and full-viewport immersive layout.')

const app = read('src/App.tsx')
assert.match(app, /\(screen === 'marketplace' \|\| screen === 'buyer-centre' \|\| screen === 'seller-centre'\) \? ' tikora-feature-fullscreen-marketplace'/)
assert.match(featureCss, /\.app-frame\.tikora-feature-fullscreen-marketplace > \.app-main > \.main-content\s*\{[^}]*width:\s*100%\s*;[^}]*max-width:\s*none/s)
assert.match(featureCss, /\.app-frame\.tikora-feature-fullscreen-marketplace \.app-shell\s*\{[^}]*width:\s*100%\s*;[^}]*max-width:\s*none/s)
console.log('Verified Marketplace, Buyer Centre and Seller Centre replace the dashboard with a full-viewport page.')
