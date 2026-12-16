import { access, copyFile, mkdir, readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRoot = join(root, 'reference-sources', 'Temporary-Reference')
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

await access(join(sourceRoot, 'README.md')).catch(() => {
  throw new Error('Temporary-Reference submodule is missing. Run npm run references:init first.')
})

const copied = []
for (const item of selections) {
  const source = join(sourceRoot, item.source)
  const destination = join(outputRoot, item.output)
  await access(source).catch(() => {
    throw new Error('Required reference asset is missing: ' + item.source)
  })
  await mkdir(dirname(destination), { recursive: true })
  await copyFile(source, destination)
  copied.push({ feature: item.feature, source: item.source, output: item.output })
}

const manifestPath = join(outputRoot, 'manifest.json')
await mkdir(outputRoot, { recursive: true })
await (await import('node:fs/promises')).writeFile(
  manifestPath,
  JSON.stringify({
    version: 1,
    sourceRepository: 'ravaunrichards/Temporary-Reference',
    policy: 'Only individually usable production assets are copied. Full-screen product screenshots and reference sheets are excluded.',
    assets: copied,
  }, null, 2) + '\n',
)
console.log(`Extracted ${copied.length} selected production assets (50 individual gifter badges and 1 default avatar).`)
