import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const manifest = JSON.parse(read('../public/reference-manifest.json'))
const app = read('../src/App.tsx')
const data = read('../src/data.ts')
const assets = manifest.assets ?? []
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
assert.equal(manifest.repositories.length, 11)
assert.deepEqual(manifest.repositories.map((repo) => repo.name).sort(), [...expectedRepositories].sort())
assert.equal(manifest.totals.temporary, 0)
assert.ok(!existsSync(fileURLToPath(new URL('../public/reference-intake-manifest.json', import.meta.url))),
  'The temporary intake manifest must not be shipped in the Tikora runtime.')
assert.ok(!app.includes('reference-intake-manifest.json'), 'The app must load only the unified permanent manifest.')
assert.ok(app.includes("fetch('/reference-manifest.json', { cache: 'no-store' })"))
assert.ok(app.includes('Connected permanent repositories'))
assert.ok(app.includes("asset.kind === 'image'"), 'Images and non-image source references must render differently.')
assert.ok(assets.length > 0)
assert.ok(assets.every((asset) => expectedRepositories.includes(asset.source)))
assert.ok(assets.every((asset) => asset.rawUrl.includes('/ravaunrichards/' + asset.source + '/main/')))
assert.ok(!assets.some((asset) => /raw\.githubusercontent\.com\/ravaunrichards\/(Temporary-References-1|Temporary-References-2)\//.test(asset.rawUrl)))
assert.ok(data.includes('Tikora-CoHost-References'))
assert.ok(data.includes('Tikora-Multi-Guest-References'))
assert.ok(manifest.repositories.some((repo) => repo.name === 'Tikora-Infrastructure-References'))
assert.equal(manifest.totals.legacyUnavailable, 81)
console.log('Verified one production manifest, all 11 permanent repositories, permanent-hosted source URLs, no temporary runtime manifest or URLs, and separate Co-Host/Multi-Guest references.')
