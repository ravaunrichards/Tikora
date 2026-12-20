import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await readFile(join(root, 'public/reference-manifest.json'), 'utf8'))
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
  const permanentPath = 'references/' + item.source
  const asset = manifest.assets.find((entry) => entry.permanentRepository === 'Tikora-UI-UX-References' && entry.permanentPath === permanentPath && entry.kind === 'image')
  if (!asset || !asset.rawUrl) {
    throw new Error('Required permanent reference mapping is missing: ' + item.source)
  }
  // GitHub raw-content endpoints can throttle the 51-file extraction job.
  // Retry transient rate limits and server errors instead of failing the full
  // build on a temporary 429. Respect Retry-After when GitHub provides it.
  let response
  for (let attempt = 0; attempt < 6; attempt += 1) {
    response = await fetch(asset.rawUrl)
    if (response.ok) break
    const retryable = response.status === 429 || response.status >= 500
    if (!retryable || attempt === 5) {
      throw new Error('Unable to fetch permanent reference asset (' + response.status + '): ' + asset.rawUrl)
    }
    const retryAfter = Number(response.headers.get('retry-after'))
    const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 30000)
      : Math.min(1000 * (2 ** attempt), 16000)
    console.warn('Temporary HTTP ' + response.status + ' while fetching reference asset; retrying in ' + delayMs + 'ms.')
    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }
  const destination = join(outputRoot, item.output)
  await mkdir(dirname(destination), { recursive: true })
  await writeFile(destination, Buffer.from(await response.arrayBuffer()))
  copied.push({
    feature: item.feature,
    sourceRepository: 'ravaunrichards/Tikora-UI-UX-References',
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
    policy: 'Only individually usable production assets are copied from the permanent Tikora-UI-UX-References repository. Full-screen product screenshots and reference sheets are excluded.',
    assets: copied,
  }, null, 2) + '\n',
)
console.log(`Extracted ${copied.length} selected, individually usable assets from permanent reference URLs.`)
