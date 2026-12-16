import { access, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await (await import('node:fs/promises')).readFile(join(root, 'public/reference-manifest.json'), 'utf8'))
const outputRoot = join(root, 'public', 'assets', 'reference-selected')

const selections = [
  {
    source: 'default profile avatar/default-profile-avatar-3d.svg',
    output: 'avatars/default-profile-avatar-3d.svg',
    feature: 'profile-avatar',
  },
  ...Array.from({ length: 50 }, (_, index) => {
    const level = String(index + 1).padStart(2, '0')
    return {
      source: `Level_Badges_01-50_Individual/level_${level}.png`,
      output: `gifter-levels/level_${level}.png`,
      feature: 'gifter-level-' + level,
    }
  }),
]

const copied = []
for (const item of selections) {
  const asset = manifest.assets.find((entry) => entry.originalSource === 'Temporary-Reference' && entry.originalPath === item.source)
  if (!asset || !asset.permanentRepository || !asset.permanentPath || !asset.rawUrl) {
    throw new Error('Required permanent reference mapping is missing: ' + item.source)
  }
  const response = await fetch(asset.rawUrl)
  if (!response.ok) throw new Error('Unable to fetch permanent reference asset (' + response.status + '): ' + asset.rawUrl)
  const destination = join(outputRoot, item.output)
  await mkdir(dirname(destination), { recursive: true })
  await writeFile(destination, Buffer.from(await response.arrayBuffer()))
  copied.push({
    feature: item.feature,
    originalSource: asset.originalSource,
    source: item.source,
    permanentRepository: asset.permanentRepository,
    permanentPath: asset.permanentPath,
    output: item.output,
  })
}

const manifestPath = join(outputRoot, 'manifest.json')
await mkdir(outputRoot, { recursive: true })
await writeFile(
  manifestPath,
  JSON.stringify({
    version: 2,
    sourceRepository: 'ravaunrichards/Tikora-UI-UX-References',
    originalSourceRepository: 'ravaunrichards/Temporary-Reference',
    policy: 'Only individually usable production assets are copied from permanent category repositories. Full-screen product screenshots and reference sheets are excluded.',
    assets: copied,
  }, null, 2) + '\n',
)
console.log(`Extracted ${copied.length} selected, individually usable assets from permanent reference URLs.`)
