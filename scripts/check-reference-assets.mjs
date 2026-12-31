import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const root = resolve('.')
const selectedRoot = join(root, 'public/assets/reference-selected')
const manifest = JSON.parse(await readFile(join(selectedRoot, 'manifest.json'), 'utf8'))
assert.equal(manifest.sourceRepository, 'ravaunrichards/Tikora-UI-UX-References')
assert.equal(manifest.assets.length, 1, 'Only the neutral default avatar remains in the selected reference asset bundle.')
assert.equal(manifest.assets.filter((asset) => asset.feature.startsWith('gifter-level-')).length, 0)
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
assert.ok(rankings.includes('function RankingRibbon'))
assert.ok(rankings.includes('TIKORA ranking ribbons'))
assert.ok(!rankings.includes('Tikora-UI-UX-References/main/references/Crop%20References/Daily%20Ranking%20Badge'))
assert.ok(!rankings.includes('Screenshot_20261112_02'))
assert.ok(data.includes('tikoraRankingRibbonAsset'))
assert.ok(!data.includes('Screenshot_20261112_020335_TikTok'))
assert.ok(!data.includes('Screenshot_20261112_020350_TikTok'))

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
assert.ok(pkg.scripts.prebuild.includes('node scripts/extract-required-reference-assets.mjs'), 'Prebuild must continue extracting permanent reference assets.')
assert.ok(pkg.scripts.prebuild.includes('node scripts/bundle-academy.mjs'), 'Prebuild must bundle Academy into TIKORA.')
assert.ok(pkg.scripts.prebuild.includes('node scripts/check-academy-integration.mjs'), 'Prebuild must verify the integrated Academy bundle.')
console.log('Verified the neutral default avatar is the only selected reference asset; all gifter badges and ranking ribbons use original TIKORA artwork.')
