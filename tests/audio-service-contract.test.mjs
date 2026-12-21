import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const client = await readFile(new URL('../src/lib/audio-assets.ts', import.meta.url), 'utf8')
const library = await readFile(new URL('../src/AudioLibrary.tsx', import.meta.url), 'utf8')

test('audio catalogue requests use one authenticated Edge Function boundary', () => {
  assert.match(client, /functions\.invoke\('audio-catalog-api'/)
  assert.match(client, /action: 'preferences_get'/)
  assert.match(client, /action: 'preferences_set'/)
  assert.match(library, /audioCatalogRequest</)
  assert.match(library, /createAudioPreviewUrl\(asset\.id, 300\)/)
  assert.doesNotMatch(library, /functions\.invoke\('audio-asset-access'/)
  assert.doesNotMatch(library, /functions\.invoke\('audio-catalog-api'/)
})

test('preferred playback uses metadata and the signed access service, not direct storage paths', () => {
  assert.match(client, /action: 'metadata', assetId: preference\.asset_id/)
  assert.match(client, /functions\.invoke\('audio-asset-access'/)
  assert.match(client, /return false/)
  assert.doesNotMatch(client, /\.from\('audio_assets'/)
  assert.doesNotMatch(client, /\.from\('audio_asset_preferences'/)
})

test('asset identifiers are passed consistently to metadata and signed access', () => {
  assert.match(client, /assetId: preference\.asset_id/)
  assert.match(client, /requestAudioAssetUrl\(details\.asset\.id, 'preview'/)
})
