import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('TIKORA Studio is registered in the Music & DJ category', () => {
  const app = read('src/App.tsx')
  assert.match(app, /id: 'music-studio', icon: 'audio', label: 'TIKORA Studio'/)
  assert.match(app, /title: 'Music & DJ'[\s\S]*?screenIds: \['music-studio', 'mixwave', 'media-player'\]/)
  assert.match(app, /screen === 'music-studio'[\s\S]*?TikoraStudioFeature/)
})

test('TIKORA Studio reuses the authenticated TIKORA session', () => {
  const app = read('src/App.tsx')
  assert.match(app, /sessionRequiredScreens[\s\S]*?'music-studio'/)
  assert.match(app, /TikoraStudioFeature userId=\{session\.user\.id\}/)
  assert.match(app, /renderFeatureSignInRequired\('TIKORA Studio'\)/)
})

test('Studio module is linked and loaded by the existing application build', () => {
  assert.match(read('.gitmodules'), /path = modules\/Tikora_Studio/)
  assert.match(read('package.json'), /modules\/Tikora_Studio/)
  assert.equal(existsSync(new URL('../modules/Tikora_Studio/src/TikoraStudioFeature.tsx', import.meta.url)), true)
})

test('audio and video workspaces remain distinct', () => {
  const feature = read('modules/Tikora_Studio/src/TikoraStudioFeature.tsx')
  assert.match(feature, /workspace === 'music'/)
  assert.match(feature, /workspace === 'video'/)
  assert.match(feature, /OfflineAudioContext/)
  assert.match(feature, /video\/webm/)
})
