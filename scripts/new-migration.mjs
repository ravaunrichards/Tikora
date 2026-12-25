import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gitBlobSha1, loadVerifiedMigrationSet, MIGRATION_DIRECTORY, MIGRATION_MANIFEST_PATH } from './migration-manifest.mjs'

const args = process.argv.slice(2)
const nameIndex = args.indexOf('--name')
if (nameIndex < 0 || !args[nameIndex + 1]) {
  console.error('Usage: npm run migration:new -- --name add_descriptive_feature')
  process.exit(1)
}

const inputName = args[nameIndex + 1]
const tokens = inputName.toLowerCase().match(/[a-z0-9]+/g) ?? []
if (tokens.length === 0) throw new Error('Migration name must contain letters or numbers.')
const acronyms = { api: 'API', rbac: 'RBAC', rls: 'RLS', rpc: 'RPC', url: 'URL', id: 'ID', dm: 'DM', pg: 'PG', ui: 'UI', ux: 'UX', livekit: 'LiveKit', paypal: 'PayPal', tikora: 'Tikora', meetwave: 'MeetWave', gamewave: 'GameWave', sql: 'SQL', jwt: 'JWT', fk: 'FK', xp: 'XP' }
const title = tokens.map((word) => acronyms[word] ?? word[0].toUpperCase() + word.slice(1)).join('_')

const { manifest, entries } = await loadVerifiedMigrationSet()
const sequence = entries.length + 1
if (sequence > 999) throw new Error('The three-digit migration sequence is exhausted.')
const file = String(sequence).padStart(3, '0') + '_' + title + '.sql'
if (entries.some((entry) => entry.file.toLowerCase() === file.toLowerCase())) {
  throw new Error('A migration with this title already exists: ' + file)
}

function timestampToEpoch(version) {
  return Date.UTC(
    Number(version.slice(0, 4)),
    Number(version.slice(4, 6)) - 1,
    Number(version.slice(6, 8)),
    Number(version.slice(8, 10)),
    Number(version.slice(10, 12)),
    Number(version.slice(12, 14)),
  )
}
function formatTimestamp(epoch) {
  const date = new Date(epoch)
  return date.getUTCFullYear().toString().padStart(4, '0') +
    String(date.getUTCMonth() + 1).padStart(2, '0') +
    String(date.getUTCDate()).padStart(2, '0') +
    String(date.getUTCHours()).padStart(2, '0') +
    String(date.getUTCMinutes()).padStart(2, '0') +
    String(date.getUTCSeconds()).padStart(2, '0')
}

const lastVersion = entries.at(-1)?.version ?? '19700101000000'
const version = formatTimestamp(Math.max(Date.now(), timestampToEpoch(lastVersion) + 1000))
const contents = '-- Tikora migration ' + String(sequence).padStart(3, '0') + ': ' + title.replaceAll('_', ' ') + '\n' +
  '-- Native Supabase version: ' + version + '\n' +
  '-- Add reviewed SQL statements below. Do not rewrite an applied migration.\n\n'
const filePath = join(MIGRATION_DIRECTORY, file)
const temporaryManifestPath = MIGRATION_MANIFEST_PATH + '.tmp'
await mkdir(MIGRATION_DIRECTORY, { recursive: true })
await writeFile(filePath, contents, { flag: 'wx' })

try {
  const nextManifest = {
    ...manifest,
    entries: [...entries, {
      sequence,
      version,
      file,
      gitBlobSha1: gitBlobSha1(Buffer.from(contents, 'utf8')),
    }],
  }
  await writeFile(temporaryManifestPath, JSON.stringify(nextManifest, null, 2) + '\n', 'utf8')
  await rename(temporaryManifestPath, MIGRATION_MANIFEST_PATH)
} catch (error) {
  await rm(filePath, { force: true })
  await rm(temporaryManifestPath, { force: true })
  throw error
}

console.log('Created ' + file)
console.log('Supabase native version: ' + version)
console.log('Next: edit the SQL, run npm run check:migrations, then test through the CLI staging directory.')
