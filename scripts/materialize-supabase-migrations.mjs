import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { relative, resolve, sep, join } from 'node:path'
import { loadVerifiedMigrationSet, MIGRATION_DIRECTORY, REPOSITORY_ROOT, SUPABASE_ROOT } from './migration-manifest.mjs'

function readOutputArgument(args) {
  const index = args.indexOf('--out')
  if (index < 0 || !args[index + 1]) {
    throw new Error('Usage: node scripts/materialize-supabase-migrations.mjs --out <temporary-project-directory>')
  }
  return resolve(args[index + 1])
}

const outputRoot = readOutputArgument(process.argv.slice(2))
const relativeOutput = relative(REPOSITORY_ROOT, outputRoot)
if (relativeOutput === '' || (relativeOutput !== '..' && !relativeOutput.startsWith('..' + sep))) {
  throw new Error('The Supabase CLI staging directory must be outside the Git repository.')
}

const { entries } = await loadVerifiedMigrationSet()
const stagedSupabaseRoot = join(outputRoot, 'supabase')
await rm(outputRoot, { recursive: true, force: true })
await mkdir(outputRoot, { recursive: true })

await cp(SUPABASE_ROOT, stagedSupabaseRoot, {
  recursive: true,
  filter(source) {
    const path = relative(SUPABASE_ROOT, source)
    if (path === 'migrations' || path.startsWith('migrations' + sep)) return false
    if (path === '.temp' || path.startsWith('.temp' + sep)) return false
    return true
  },
})

const stagedMigrationDirectory = join(stagedSupabaseRoot, 'migrations')
await mkdir(stagedMigrationDirectory, { recursive: true })

for (const entry of entries) {
  const source = join(MIGRATION_DIRECTORY, entry.file)
  const target = join(stagedMigrationDirectory, entry.version + '_' + entry.file)
  const contents = await readFile(source)
  await writeFile(target, contents, { flag: 'wx' })
}

console.log('Materialized ' + entries.length + ' clean-numbered Tikora migrations into the Supabase CLI workdir.')
console.log('Source folder: supabase/migrations/NNN_Name.sql')
console.log('Generated CLI folder: ' + join(stagedMigrationDirectory, '<14-digit-version>_<NNN_Name>.sql'))
console.log('This staging directory is temporary; do not commit it.')
