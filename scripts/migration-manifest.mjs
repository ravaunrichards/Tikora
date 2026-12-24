import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPOSITORY_ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const SUPABASE_ROOT = join(REPOSITORY_ROOT, 'supabase')
export const MIGRATION_DIRECTORY = join(SUPABASE_ROOT, 'migrations')
export const MIGRATION_MANIFEST_PATH = join(SUPABASE_ROOT, 'migration-manifest.json')

export function gitBlobSha1(value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value)
  const header = Buffer.from('blob ' + bytes.length + '\0', 'utf8')
  return createHash('sha1').update(Buffer.concat([header, bytes])).digest('hex')
}

export async function loadVerifiedMigrationSet() {
  const manifestText = await readFile(MIGRATION_MANIFEST_PATH, 'utf8')
  const manifest = JSON.parse(manifestText)
  if (manifest.formatVersion !== 1 || !Array.isArray(manifest.entries)) {
    throw new Error('Unsupported or invalid supabase/migration-manifest.json')
  }

  const seenVersions = new Set()
  const seenFiles = new Set()
  const seenBlobHashes = new Set()
  const seenContentHashes = new Set()
  const bySequence = new Map()
  let previousVersion = ''

  for (let index = 0; index < manifest.entries.length; index += 1) {
    const entry = manifest.entries[index]
    const expectedSequence = index + 1
    const sequencePrefix = String(expectedSequence).padStart(3, '0') + '_'
    const prefix = entry.version + '_' + sequencePrefix

    if (entry.sequence !== expectedSequence) {
      throw new Error('Migration manifest sequence gap: expected ' + sequencePrefix.slice(0, 3) + ', received ' + entry.sequence)
    }
    if (typeof entry.version !== 'string' || !/^\d{14}$/.test(entry.version)) {
      throw new Error('Invalid 14-digit Supabase version for ' + entry.file)
    }
    if (previousVersion && entry.version <= previousVersion) {
      throw new Error('Supabase migration versions must be unique and increasing at ' + entry.file)
    }
    if (typeof entry.file !== 'string' || !entry.file.startsWith(prefix) ||
        !/^\d{14}_\d{3}_[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)*\.sql$/.test(entry.file)) {
      throw new Error('Migration filename must use YYYYMMDDHHMMSS_NNN_Descriptive_Title.sql: ' + entry.file)
    }
    if (seenVersions.has(entry.version) || seenFiles.has(entry.file)) {
      throw new Error('Duplicate migration version or filename: ' + entry.file)
    }
    if (typeof entry.gitBlobSha1 !== 'string' || !/^[a-f0-9]{40}$/.test(entry.gitBlobSha1)) {
      throw new Error('Missing Git blob SHA-1 provenance for ' + entry.file)
    }

    const filePath = join(MIGRATION_DIRECTORY, entry.file)
    const contents = await readFile(filePath)
    const actualBlobSha = gitBlobSha1(contents)
    if (actualBlobSha !== entry.gitBlobSha1) {
      throw new Error('Migration content does not match manifest provenance: ' + entry.file)
    }
    const contentHash = createHash('sha256').update(contents).digest('hex')
    if (seenContentHashes.has(contentHash) || seenBlobHashes.has(actualBlobSha)) {
      throw new Error('Duplicate SQL contents detected: ' + entry.file)
    }

    if (entry.historicalDuplicateOfSequence !== undefined) {
      const canonical = bySequence.get(entry.historicalDuplicateOfSequence)
      if (!canonical || entry.historicalDuplicateOfSequence >= entry.sequence) {
        throw new Error('Historical duplicate marker must reference an earlier migration: ' + entry.file)
      }
      if (entry.originalSqlBlobSha1 !== canonical.gitBlobSha1) {
        throw new Error('Historical duplicate marker lost its original SQL blob provenance: ' + entry.file)
      }
      const marker = contents.toString('utf8')
      const canonicalSequenceFile = canonical.file.replace(/^\d{14}_/, '')
      if (!marker.startsWith('-- Historical no-op: duplicate of ' + canonicalSequenceFile)) {
        throw new Error('Historical duplicate entry must be a documented no-op marker: ' + entry.file)
      }
    } else if (entry.originalSqlBlobSha1 !== undefined) {
      throw new Error('Unexpected originalSqlBlobSha1 on non-duplicate migration: ' + entry.file)
    }

    seenVersions.add(entry.version)
    seenFiles.add(entry.file)
    seenBlobHashes.add(actualBlobSha)
    seenContentHashes.add(contentHash)
    bySequence.set(entry.sequence, entry)
    previousVersion = entry.version
  }

  const actualFiles = (await readdir(MIGRATION_DIRECTORY)).filter((name) => name.endsWith('.sql')).sort()
  const expectedFiles = manifest.entries.map((entry) => entry.file).sort()
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    const missing = expectedFiles.filter((file) => !actualFiles.includes(file))
    const unexpected = actualFiles.filter((file) => !expectedFiles.includes(file))
    throw new Error('Migration folder and manifest differ. Missing: ' + missing.join(', ') + '. Unexpected: ' + unexpected.join(', '))
  }

  return {
    manifest,
    entries: manifest.entries,
    duplicateCount: manifest.entries.filter((entry) => entry.historicalDuplicateOfSequence !== undefined).length,
  }
}
