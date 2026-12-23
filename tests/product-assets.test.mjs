import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { resolve, sep } from 'node:path'

const root = resolve('.')
const publicRoot = resolve(root, 'public')
const manifest = JSON.parse(await readFile(resolve(publicRoot, 'assets/library/manifest.json'), 'utf8'))

test('local product asset manifest and files are complete', async () => {
  assert.equal(manifest.version, 1)
  assert.equal(manifest.kind, 'local-product-assets')
  assert.equal(manifest.totals.total, 74)
  assert.equal(manifest.assets.length, 74)
  assert.equal(new Set(manifest.assets.map((asset) => asset.path)).size, 75)
  let bytes = 0
  for (const asset of manifest.assets) {
    assert.ok(asset.path.startsWith('assets/library/'))
    assert.ok(asset.originalSource && asset.originalPath && asset.name && asset.collection)
    const filePath = resolve(publicRoot, asset.path)
    assert.ok(filePath.startsWith(resolve(publicRoot, 'assets/library') + sep))
    const file = await stat(filePath)
    assert.equal(file.size, asset.bytes, 'Byte size mismatch: ' + asset.path)
    bytes += file.size
  }
  assert.equal(bytes, manifest.totals.bytes)
})
