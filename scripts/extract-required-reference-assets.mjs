import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await readFile(join(root, 'public/reference-manifest.json'), 'utf8'))
const outputRoot = join(root, 'public', 'assets', 'reference-selected')
// Pin the immutable CDN fallback to the verified current reference-repository commit.
// Update this only when the canonical reference repository advances.
const REFERENCE_ASSET_COMMIT = 'fd96f4381e1967116d5646609146163b711cb28a'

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
  // GitHub raw-content endpoints can intermittently return 503 during CI.
  // Keep the permanent GitHub source as canonical, but fall back to jsDelivr's
  // GitHub mirror for the exact same repository path when raw content is down.
  const encodedPath = item.source.split('/').map(encodeURIComponent).join('/')
  const urls = [
    asset.rawUrl,
    'https://rawcdn.githack.com/ravaunrichards/Tikora-UI-UX-References/' + REFERENCE_ASSET_COMMIT + '/references/' + encodedPath,
    'https://cdn.jsdelivr.net/gh/ravaunrichards/Tikora-UI-UX-References@main/references/' + encodedPath,
  ]
  let response
  let lastStatus = 0
  for (const url of urls) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        response = await fetch(url)
      } catch (error) {
        if (attempt === 2) {
          console.warn('Reference asset endpoint unavailable: ' + url + ' (' + error.message + ')')
          break
        }
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)))
        continue
      }
      if (response.ok) break
      lastStatus = response.status
      const retryable = response.status === 403 || response.status === 429 || response.status >= 500
      if (!retryable || attempt === 2) break
      const retryAfter = Number(response.headers.get('retry-after'))
      const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 10000)
        : 1000 * (attempt + 1)
      console.warn('Temporary HTTP ' + response.status + ' from ' + url + '; retrying in ' + delayMs + 'ms.')
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
    if (response?.ok) break
  }
  if (!response?.ok) {
    throw new Error('Unable to fetch permanent reference asset from canonical or mirror source (last HTTP status ' + lastStatus + '): ' + asset.rawUrl)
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
