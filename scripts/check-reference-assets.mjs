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
assert.ok(app.includes('src={gifterLevelBadgeAsset(profile.gifterLevel)}'), 'Public profile must render the canonical profile gifter level badge.')
assert.ok(!app.includes('gifterBadgeSpritePosition'))
assert.ok(styles.includes('object-fit: contain'))
const rankings = await readFile(join(root, 'src/Rankings.tsx'), 'utf8')
assert.ok(rankings.includes('https://cdn.jsdelivr.net/gh/ravaunrichards/Tikora-UI-UX-References@main/references/Crop%20References/Daily%20Ranking%20Badge/png/'), 'Daily ranking badge references must use the jsDelivr mirror to avoid browser ORB failures.')
assert.ok(!rankings.includes('https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/Crop%20References/Daily%20Ranking%20Badge/png/'), 'Daily ranking badges must not use the raw GitHub asset host.')
assert.ok(!rankings.includes('Temporary-Reference/main/Crop%20References/Daily%20Ranking%20Badge'))
assert.ok(!rankings.includes('Badge artwork from the Temporary-Reference collection.'))
assert.equal((rankings.match(/Screenshot_20261112_02[0-9]+_TikTok\([12]\)\.png/g) ?? []).length >= 8, true, 'All eight daily ranking badge references must remain wired.')

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
assert.ok(pkg.scripts.prebuild.includes('node scripts/extract-required-reference-assets.mjs'), 'Prebuild must continue extracting permanent reference assets.')
assert.ok(pkg.scripts.prebuild.includes('node scripts/bundle-academy.mjs'), 'Prebuild must bundle Academy into TIKORA.')
assert.ok(pkg.scripts.prebuild.includes('node scripts/check-academy-integration.mjs'), 'Prebuild must verify the integrated Academy bundle.')
console.log('Verified 51 selected production assets extracted directly from the permanent UI/UX reference repository.')
