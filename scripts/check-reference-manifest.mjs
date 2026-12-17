import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const manifestPath = fileURLToPath(new URL('../public/reference-manifest.json', import.meta.url))
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const expectedRepositories = [
  'Tikora-References',
  'Tikora-CoHost-References',
  'Tikora-Multi-Guest-References',
  'Tikora-Live-Streaming-References',
  'Tikora-Messaging-References',
  'Tikora-Authentication-References',
  'Tikora-Database-References',
  'Tikora-API-References',
  'Tikora-Security-References',
  'Tikora-UI-UX-References',
  'Tikora-Infrastructure-References',
]
assert.equal(manifest.version, 2, 'The permanent repository manifest must use schema version 2.')
assert.deepEqual(manifest.repositories.map((repo) => repo.name).sort(), [...expectedRepositories].sort())
assert.deepEqual(manifest.generatedFrom.slice().sort(), expectedRepositories.map((repo) => 'ravaunrichards/' + repo).sort())
assert.equal(manifest.totals.repositories, 11)
assert.equal(manifest.totals.temporary, 0, 'Temporary sources must not be runtime catalogue entries.')
assert.equal(manifest.totals.total, manifest.assets.length)
assert.equal(manifest.totals.permanent, manifest.assets.length)
assert.equal(manifest.totals.images, manifest.assets.filter((asset) => asset.kind === 'image').length)
assert.equal(manifest.totals.documents, manifest.assets.filter((asset) => asset.kind === 'document').length)
assert.equal(manifest.totals.sourceFiles, manifest.assets.filter((asset) => asset.kind === 'source').length)
const repos = new Map(manifest.repositories.map((repo) => [repo.name, repo]))
const seen = new Set()
let bytes = 0
for (const asset of manifest.assets) {
  assert.ok(repos.has(asset.source), 'Unknown runtime repository: ' + asset.source)
  assert.equal(asset.permanentRepository, asset.source)
  assert.equal(asset.permanentPath, asset.path)
  assert.ok(asset.path && !asset.path.startsWith('/') && !asset.path.split('/').some((part) => part === '..' || part === '.' || !part))
  assert.ok(asset.name && asset.category && asset.kind)
  assert.ok(Number.isSafeInteger(asset.bytes) && asset.bytes > 0)
  const key = asset.source + ':' + asset.path
  assert.ok(!seen.has(key), 'Duplicate permanent file: ' + key)
  seen.add(key)
  const encoded = asset.path.split('/').map(encodeURIComponent).join('/')
  assert.equal(asset.rawUrl, 'https://raw.githubusercontent.com/ravaunrichards/' + asset.source + '/main/' + encoded)
  assert.equal(asset.htmlUrl, 'https://github.com/ravaunrichards/' + asset.source + '/blob/main/' + encoded)
  assert.equal(new URL(asset.rawUrl).hostname, 'raw.githubusercontent.com')
  assert.equal(new URL(asset.htmlUrl).hostname, 'github.com')
  assert.equal(asset.availability, 'available')
  bytes += asset.bytes
}
assert.equal(bytes, manifest.totals.bytes)
for (const repo of manifest.repositories) {
  const repoAssets = manifest.assets.filter((asset) => asset.source === repo.name)
  assert.equal(repo.assetCount, repoAssets.length, 'Repository asset count mismatch: ' + repo.name)
  assert.ok(repo.url.startsWith('https://github.com/ravaunrichards/'))
}
assert.equal(manifest.totals.legacyUnavailable, 81)
console.log('Verified ' + manifest.assets.length + ' files hosted by all 11 permanent Tikora repositories; ' +
  manifest.totals.images + ' images, ' + (manifest.totals.documents + manifest.totals.sourceFiles) +
  ' documents/source files, zero temporary runtime sources, and 81 clearly identified unavailable legacy records.')
