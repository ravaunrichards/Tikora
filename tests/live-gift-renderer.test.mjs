import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const viewer = read('src/Tikora3DModelViewer.tsx')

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
  assert.match(renderer, /parsed\\.protocol === 'https:'/)
  assert.match(renderer, /mp4\|webm/)
  assert.match(renderer, /gif\|webp\|png/)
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

test('3D gift assets use the interactive GLB viewer with safe preview fallback', () => {
  const renderer = read('src/LiveGiftEffect.tsx')
  const gallery = read('src/GiftGallery.tsx')
  const data = read('src/data.ts')

  assert.match(renderer, /function glbModel/)
  assert.match(renderer, /Tikora3DModelViewer/)
  assert.match(renderer, /posterUrl=\{previewKind === 'image' \? previewUrl : artwork \?\? fallbackArtwork\}/)
  assert.match(gallery, /Tikora3DModelViewer/)
  assert.match(gallery, /giftModelAsset\(selectedGift\.id\)/)
  assert.match(gallery, /one of five original TIKORA prototypes/)
  assert.match(data, /export function giftModelAsset\(giftId: string\)/)
  assert.match(data, /\/prototype\/model\.glb/)
  assert.match(viewer, /model-viewer\/4\.4\.0/)
  assert.match(viewer, /camera-controls/)
  assert.match(viewer, /prefers-reduced-motion/)
  assert.match(viewer, /parsed\\.protocol === 'https:'/)
  assert.match(viewer, /pathname\.toLowerCase\(\)\.endsWith\('\.glb'\)/)
  assert.match(viewer, /3D preview unavailable/)
})
