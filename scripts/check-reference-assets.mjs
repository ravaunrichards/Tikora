import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const root = resolve('.')
const selectedRoot = join(root, 'public/assets/reference-selected')
const manifest = JSON.parse(await readFile(join(selectedRoot, 'manifest.json'), 'utf8'))
assert.equal(manifest.sourceRepository, 'ravaunrichards/Tikora-UI-UX-References')
assert.equal(manifest.assets.length, 51)
assert.equal(manifest.assets.filter((asset) => asset.feature.startsWith('gifter-level-')).length, 50)
assert.equal(manifest.assets.filter((asset) => asset.feature === 'profile-avatar').length, 1)
for (const asset of manifest.assets) {
  assert.equal(asset.permanentRepository, 'Tikora-UI-UX-References')
  assert.ok(!/Screenshot|\.jpg$/i.test(asset.source), 'Screenshot captures must not be shipped as production assets')
  await access(join(selectedRoot, asset.output))
}
const data = await readFile(join(root, 'src/data.ts'), 'utf8')
const app = await readFile(join(root, 'src/App.tsx'), 'utf8')
const styles = await readFile(join(root, 'src/styles.css'), 'utf8')
assert.ok(data.includes("export const defaultAvatarReference = '/assets/reference-selected/avatars/default-profile-avatar-3d.svg'"))
assert.ok(data.includes('export const gifterLevelBadgeAsset ='))
assert.ok(app.includes('src={gifterLevelBadgeAsset(level)}'))
assert.ok(app.includes('src={gifterLevelBadgeAsset(gifterLevel)}'))
assert.ok(!app.includes('gifterBadgeSpritePosition'))
assert.ok(styles.includes('object-fit: contain'))
const rankings = await readFile(join(root, 'src/Rankings.tsx'), 'utf8')
assert.ok(rankings.includes("src={'/assets/ranking-badges/' + name}"), 'Daily ranking badges must use the bundled production assets')
const rankingBadgeNames = [
  'Screenshot_20261112_021224_TikTok(1).png',
  'Screenshot_20261112_021224_TikTok(2).png',
  'Screenshot_20261112_021309_TikTok(1).png',
  'Screenshot_20261112_021309_TikTok(2).png',
  'Screenshot_20261112_021333_TikTok(1).png',
  'Screenshot_20261112_021343_TikTok(1).png',
  'Screenshot_20261112_021355_TikTok(1).png',
  'Screenshot_20261112_021407_TikTok(1).png',
]
for (const name of rankingBadgeNames) {
  assert.ok(rankings.includes("'" + name + "'"), 'Ranking badge must remain wired: ' + name)
  await access(join(root, 'public/assets/ranking-badges', name))
}
assert.ok(!rankings.includes('Temporary-Reference/main/Crop%20References/Daily%20Ranking%20Badge'))
assert.ok(!rankings.includes('Badge artwork from the Temporary-Reference collection.'))

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
assert.equal(pkg.scripts.prebuild, 'node scripts/extract-required-reference-assets.mjs')
console.log('Verified 51 selected production assets extracted directly from the permanent UI/UX reference repository.')
