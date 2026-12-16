import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const root = resolve('.')
const manifestPath = join(root, 'public/assets/reference-selected/manifest.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
assert.equal(manifest.sourceRepository, 'ravaunrichards/Tikora-UI-UX-References')
assert.equal(manifest.originalSourceRepository, 'ravaunrichards/Temporary-Reference')
assert.equal(manifest.assets.length, 51)
assert.equal(manifest.assets.filter((asset) => asset.feature.startsWith('gifter-level-')).length, 50)
assert.equal(manifest.assets.filter((asset) => asset.feature === 'profile-avatar').length, 1)
for (const asset of manifest.assets) {
  assert.ok(!/Screenshot|\.jpg$/i.test(asset.source), 'Screenshots must not be shipped as production assets')
  await access(join(root, 'public/assets/reference-selected', asset.output))
}
const data = await readFile(join(root, 'src/data.ts'), 'utf8')
const app = await readFile(join(root, 'src/App.tsx'), 'utf8')
const styles = await readFile(join(root, 'src/styles.css'), 'utf8')
assert.ok(data.includes("export const defaultAvatarReference = '/assets/reference-selected/avatars/default-profile-avatar-3d.svg'"))
assert.ok(data.includes('export const gifterLevelBadgeAsset ='))
assert.ok(app.includes('src={gifterLevelBadgeAsset(level)}'), 'Each collection tile must render its own extracted badge image')
assert.ok(app.includes('src={gifterLevelBadgeAsset(gifterLevel)}'), 'The current level emblem must use its own extracted badge')
assert.ok(!app.includes('gifterBadgeSpritePosition'), 'The old single sprite-sheet crop must no longer drive badge rendering')
assert.ok(styles.includes('object-fit: contain'), 'Individual badge artwork must fit its own tile')
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
assert.equal(pkg.scripts.prebuild, 'node scripts/extract-required-reference-assets.mjs')
console.log('Verified 51 selected, individually usable assets; screenshot captures are excluded.')
