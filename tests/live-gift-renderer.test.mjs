import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('LIVE room hydrates only published gift assets for gifts actually sent', () => {
  const app = read('src/App.tsx')
  assert.match(app, /from\('gift_assets'\)/)
  assert.match(app, /\.eq\('status', 'published'\)/)
  assert.match(app, /\.in\('gift_id', giftIds\)/)
  assert.match(app, /new Map<string, \{ asset_type: string/)
  assert.match(app, /animationDurationMs/)
  assert.match(app, /<LiveGiftEffect/)
})

test('LIVE gift renderer embeds only safe media and never captures gift audio', () => {
  const renderer = read('src/LiveGiftEffect.tsx')
  const css = read('src/live-gift-effect.css')
  assert.match(renderer, /url\.protocol === 'https:'/)
  assert.match(renderer, /\.(mp4\|webm)/)
  assert.match(renderer, /\.(gif\|webp\|png\|jpe\?g\|avif)/)
  assert.match(renderer, /autoPlay muted playsInline/)
  assert.match(renderer, /onError=\{\(\) => setMediaFailed\(true\)\}/)
  assert.match(css, /pointer-events:none/)
  assert.match(css, /prefers-reduced-motion:reduce/)
})

test('gift asset animation duration is bounded before controlling overlay lifetime', () => {
  const app = read('src/App.tsx')
  assert.match(app, /Math\.max\(1200, Math\.min\(10000, configuredDuration\)\)/)
  assert.match(app, /Math\.max\(1200, Math\.min\(10000, activeGiftCelebration\.animationDurationMs/)
})
