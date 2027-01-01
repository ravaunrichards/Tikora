import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
const registry = await readFile(new URL('../src/modules/registry.ts', import.meta.url), 'utf8')
const feature = await readFile(new URL('../src/StreamBayFeature.tsx', import.meta.url), 'utf8')
const contract = await readFile(new URL('../docs/STREAMBAY_INTEGRATION.md', import.meta.url), 'utf8')

test('StreamBay is a session-protected immersive TIKORA screen', () => {
  assert.match(app, /type Screen = ScreenId/)
  assert.match(app, /registeredScreens: readonly Screen\[\] = registeredFeatureScreens/)
  assert.match(registry, /id: "live"[\s\S]*?screens: \[[^\]]*"streambay"/)
  assert.match(app, /immersiveScreens[\s\S]*?'streambay'/)
  assert.match(app, /sessionRequiredScreens[\s\S]*?'streambay'/)
  assert.match(app, /id: 'streambay', icon: 'video', label: 'StreamBay'/)
  assert.match(app, /screenIds: \['streambay', 'gamewave', 'live', 'short-drama', 'gifts'\]/)
  assert.match(app, /<StreamBayFeature[\s\S]*client=\{supabase\}[\s\S]*userId=\{session\.user\.id\}/)
})
test('StreamBay reads published public video posts and uses signed private media URLs', () => {
  assert.match(feature, /from\('posts'\)/)
  assert.match(feature, /\.eq\('status', 'published'\)/)
  assert.match(feature, /\.eq\('visibility', 'public'\)/)
  assert.match(feature, /\.eq\('media_type', 'video'\)/)
  assert.match(feature, /createSignedUrl\(row\.media_path, 3600\)/)
  assert.match(feature, /createSignedUrl\(path, 3600\)/)
  assert.match(feature, /from\('profiles'\)/)
  assert.match(feature, /from\('post_media_items'\)/)
  assert.doesNotMatch(feature, /SERVICE_ROLE|service_role/i)
  assert.match(feature, /from\('post_likes'\)/)
  assert.match(feature, /from\('post_bookmarks'\)/)
  assert.match(feature, /from\('post_reposts'\)/)
  assert.match(feature, /from\('comments'\)/)
  assert.match(feature, /Video actions/)
  assert.match(feature, /togglePostAction/)
  assert.match(feature, /submitComment/)
  assert.match(feature, /type FormEvent/)

})
test('StreamBay hands publishing and LIVE actions to existing TIKORA systems', () => {
  assert.match(app, /onOpenStudio=\{\(\) => setScreen\('studio'\)\}/)
  assert.match(app, /onGoLive=\{\(\) => setScreen\('live'\)\}/)
  assert.match(contract, /No new user table, profile system, storage bucket, playlist schema, wallet, payment processor, LiveKit project, or production migration/)
})
