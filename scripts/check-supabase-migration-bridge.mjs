import { readFile, readdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { loadVerifiedMigrationSet, MIGRATION_DIRECTORY, SUPABASE_ROOT } from './migration-manifest.mjs'

const root = resolve('.')
const config = await readFile(join(SUPABASE_ROOT, 'config.toml'), 'utf8')
const materializer = await readFile(join(root, 'scripts/materialize-supabase-migrations.mjs'), 'utf8')
const previewWorkflow = await readFile(join(root, '.github/workflows/supabase-preview-migrations.yml'), 'utf8')
const deployWorkflow = await readFile(join(root, '.github/workflows/deploy.yml'), 'utf8')

const configLines = config.split(/\r?\n/)
const migrationSectionStart = configLines.findIndex((line) => /^\s*\[db\.migrations\]\s*$/.test(line))
const migrationSectionEnd = configLines.findIndex((line, index) =>
  index > migrationSectionStart && /^\s*\[[^\]]+\]\s*$/.test(line)
)
const migrationSection = migrationSectionStart < 0
  ? ''
  : configLines.slice(migrationSectionStart + 1, migrationSectionEnd < 0 ? undefined : migrationSectionEnd).join('\n')
if (migrationSectionStart < 0 || !/^\s*enabled\s*=\s*false\s*$/m.test(migrationSection)) {
  throw new Error('Supabase GitHub Branching migration processing must be disabled in the committed config.')
}
if (!materializer.includes('function enableStagedMigrations') || !materializer.includes('enabled = true')) {
  throw new Error('The temporary CLI materializer must explicitly re-enable migrations in its isolated config.')
}
if (!previewWorkflow.includes('api.supabase.com/v1/projects/') ||
    !previewWorkflow.includes('db push --remote=') ||
    !previewWorkflow.includes("preview_project_status === 'ACTIVE_HEALTHY'")) {
  throw new Error('Preview migration deployment must target only a healthy Supabase PR branch.')
}
if (!deployWorkflow.includes('Materialize and deploy database migrations') ||
    !deployWorkflow.includes('db push --dry-run --remote=') ||
    !deployWorkflow.includes('db push --remote=') ||
    !deployWorkflow.includes('SUPABASE_PROJECT_REF')) {
  throw new Error('Production migrations must be applied through the isolated, explicit remote CLI workdir.')
}

const { entries } = await loadVerifiedMigrationSet()
if (entries.length < 1) throw new Error('Migration manifest unexpectedly contains no entries.')
const sourceFiles = (await readdir(MIGRATION_DIRECTORY)).filter((name) => name.endsWith('.sql'))
if (sourceFiles.length !== entries.length) throw new Error('The canonical migration folder and manifest differ.')
if (sourceFiles.some((name) => /^\d{14}_/.test(name))) {
  throw new Error('Timestamp-prefixed filenames are not allowed in the canonical migration folder.')
}
if (sourceFiles.some((name) => !/^\d{3}_[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)*\.sql$/.test(name))) {
  throw new Error('Canonical migration filenames must retain the clean NNN_Title.sql sequence.')
}

console.log('Supabase migration bridge passed.')
console.log('Canonical SQL files remain clean and sequential; native versions exist only in temporary CLI workdirs.')
console.log('Verified ' + entries.length + ' version mappings with unchanged migration manifest provenance.')
