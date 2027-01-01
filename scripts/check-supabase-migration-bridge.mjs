import { readFile, readdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { loadVerifiedMigrationSet, MIGRATION_DIRECTORY, SUPABASE_ROOT } from './migration-manifest.mjs'

const root = resolve('.')
const config = await readFile(join(SUPABASE_ROOT, 'config.toml'), 'utf8')
const materializer = await readFile(join(root, 'scripts/materialize-supabase-migrations.mjs'), 'utf8')
const deployWorkflow = await readFile(join(root, '.github/workflows/deploy.yml'), 'utf8')
const ciWorkflow = await readFile(join(root, '.github/workflows/ci.yml'), 'utf8')
const backendPackage = JSON.parse(await readFile(join(root, 'infrastructure/rebuild-v2/package.json'), 'utf8'))
const renderRelease = await readFile(join(root, 'infrastructure/rebuild-v2/scripts/render-supabase-release.mjs'), 'utf8')
const renderTrigger = await readFile(join(root, '.github/workflows/supabase-render-release-trigger.yml'), 'utf8')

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

if (backendPackage.dependencies?.supabase ||
    backendPackage.scripts?.postinstall !== 'node scripts/render-supabase-release.mjs' ||
    !renderRelease.includes("SUPABASE_CLI_VERSION = '3.6.0'") ||
    !renderRelease.includes("'supabase@' + SUPABASE_CLI_VERSION") ||
    !renderRelease.includes('export function sanitizeInstallEnvironment(env = process.env)') ||
    !renderRelease.includes('const installEnv = sanitizeInstallEnvironment(process.env)') ||
    !renderRelease.includes('DATABASE_URL|DB_URL|POOLER') ||
    !renderRelease.includes('SUPABASE_DB_POOLER_URL') ||
    !renderRelease.includes('export function resolveSupabaseDatabasePoolerUrlCandidates(env = process.env)') ||
    !renderRelease.includes('const databaseCandidates = resolveSupabaseDatabasePoolerUrlCandidates()') ||
    !renderRelease.includes('for (const candidate of databaseCandidates)') ||
    !renderRelease.includes("'migration', 'list', '--remote=' + candidate.url") ||
    !renderRelease.includes("databaseTarget = '--remote=' + candidate.url") ||
    !renderRelease.includes("'db', 'push', '--dry-run', '--include-all', databaseTarget")) {
  throw new Error('The backend must pin Supabase CLI 3.6.0, require the IPv4 Session Pooler for migrations, and exclude all deployment credentials from npm install scripts.')
}
if (!renderRelease.includes('srv-dckcf13l550s73958iu0') ||
    !renderRelease.includes('SUPABASE_ACCESS_TOKEN') ||
    !renderRelease.includes('RENDER_SERVICE_ID') ||
    !renderRelease.includes('RENDER_SERVICE_TYPE') ||
    !renderRelease.includes('RENDER_GIT_BRANCH') ||
    !renderRelease.includes('--dry-run') ||
    (renderRelease.match(/'--include-all'/g) || []).length !== 3 ||
    !renderRelease.includes("'functions', 'deploy'")) {
  throw new Error('The Render release hook must use the backend service token, validate the production service/branch, and verify migrations before applying them and deploying functions.')
}
if (deployWorkflow.includes('secrets.SUPABASE_ACCESS_TOKEN') ||
    !deployWorkflow.includes('already configured on that Render service')) {
  throw new Error('GitHub Actions must not require a duplicate Supabase secret; production Supabase release is owned by the backend Render build.')
}

if (!renderTrigger.includes('workflow_run:') ||
    !renderTrigger.includes("conclusion == 'success'") ||
    !renderTrigger.includes("head_branch == 'main'") ||
    !renderTrigger.includes('contents: write') ||
    !renderTrigger.includes('actions: write') ||
    !renderTrigger.includes('gh workflow run') ||
    !ciWorkflow.includes('workflow_dispatch:') ||
    !renderTrigger.includes('infrastructure/rebuild-v2/.supabase-release-trigger') ||
    !renderTrigger.includes('supabase/*') ||
    !renderTrigger.includes('infrastructure/rebuild-v2/*')) {
  throw new Error('Supabase-only changes must trigger the Render backend after successful main-branch CI.')
}

const { entries } = await loadVerifiedMigrationSet()

if (!materializer.includes("{ version: '20261227104549', name: '206_wipay_wallet_card_checkout' }")) {
  throw new Error('The WiPay production-only migration history marker must preserve the exact version and name returned by the live Supabase history.')
}
if (!materializer.includes("{ version: '20261228104653', name: 'lead_broadcast_core' }")) {
  throw new Error('The latest production-only migration history marker must preserve the exact version and name returned by the live Supabase history.')
}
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
console.log('Canonical SQL filenames and manifest provenance remain unchanged.')
console.log('Production migrations and Edge Functions run from the TIKORA Backend Render build, using its existing Supabase token.')
console.log('A post-CI marker bridges Supabase-only changes into the backend rootDir so Render auto-deploy is triggered.')
