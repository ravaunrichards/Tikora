import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { relative, resolve, sep, join } from 'node:path'
import { loadVerifiedMigrationSet, MIGRATION_DIRECTORY, REPOSITORY_ROOT, SUPABASE_ROOT } from './migration-manifest.mjs'

// These versions are already recorded in the production Supabase migration
// history but their original SQL files are absent from the canonical repository.
// They are history-only sentinels: Supabase skips them because their versions
// are already applied. Never use these entries for a fresh database bootstrap.
export const REMOTE_APPLIED_MIGRATION_MARKERS = [
  { version: '20261225071352', name: 'administrator_centre_premium_console' },
  { version: '20261225071820', name: 'administrator_centre_admin_rpc_guard_alignment' },
  { version: '20261225071854', name: 'administrator_centre_account_directory_pagination' },
  { version: '20261225071945', name: 'administrator_centre_worker_approval_notifications' },
  { version: '20261225072052', name: 'administrator_centre_action_request_audit_events' },
  // Production reports this version as applied, but its original SQL filename
  // is not present in the canonical migration manifest. Preserve history only.
  { version: '20261227104549', name: '206_wipay_wallet_card_checkout' },
  // Production contains this newer migration, but the canonical SQL is not in this repository.
  { version: '20261228104653', name: 'lead_broadcast_core' },
  { version: '20261229095658', name: 'tikpoint_pos_core' },
  { version: '20261229095707', name: 'tikpoint_pos_atomic_checkout' },
  { version: '20261229095711', name: 'tikpoint_pos_organization_bootstrap' },
  { version: '20261229095714', name: 'tikpoint_pos_operations' },
  { version: '20261229095718', name: 'tikpoint_pos_purchasing_returns' },
  { version: '20261229095836', name: 'tikpoint_pos_cash_refund_drawer_reconciliation' },
  { version: '20261229101147', name: 'tikpoint_pos_invoices' },
  { version: '20261229110145', name: 'tikpoint_pos_policy_performance' },
  { version: '20261229115246', name: 'tikpoint_pos_customer_access_hardening' },
  { version: '20261229142503', name: 'tikpoint_pos_configurable_tax_engine' },
  { version: '20261229143148', name: 'tikpoint_pos_team_access_management' },
  { version: '20261229143757', name: 'tikpoint_pos_product_tax_overrides' },
  { version: '20261229144039', name: 'marketplace_core' },
  { version: '20261229144042', name: 'marketplace_cart_rpc' },
  { version: '20261229144044', name: 'marketplace_buyer_seller_centres' },
  { version: '20261229144045', name: 'marketplace_admin_seller_approval' },
  { version: '20261229144047', name: 'marketplace_admin_centre_access' },
  { version: '20261229144350', name: 'tikpoint_pos_product_tax_permission_hardening' },
  { version: '20261229145914', name: 'marketplace_logistics_returns' },
  { version: '20261229145916', name: 'marketplace_admin_moderation' },
  { version: '20261229150316', name: 'marketplace_least_privilege_grants' },
  { version: '20261229152439', name: 'marketplace_admin_store_controls' },
  { version: '20261229153549', name: 'marketplace_inventory_guards' },
]

function readOutputArgument(args) {
  const index = args.indexOf('--out')
  if (index < 0 || !args[index + 1]) {
    throw new Error('Usage: node scripts/materialize-supabase-migrations.mjs --out <temporary-project-directory>')
  }
  return resolve(args[index + 1])
}

function enableStagedMigrations(config) {
  const lines = config.split(/\r?\n/)
  const sectionIndex = lines.findIndex((line) => /^\s*\[db\.migrations\]\s*(?:#.*)?$/.test(line))
  if (sectionIndex < 0) {
    while (lines.length && lines.at(-1) === '') lines.pop()
    lines.push('', '[db.migrations]', 'enabled = true')
    return lines.join('\n') + '\n'
  }

  let sectionEnd = lines.findIndex((line, index) => index > sectionIndex && /^\s*\[[^\]]+\]\s*(?:#.*)?$/.test(line))
  if (sectionEnd < 0) sectionEnd = lines.length
  const enabledIndex = lines.findIndex((line, index) => index > sectionIndex && index < sectionEnd && /^\s*enabled\s*=/.test(line))
  if (enabledIndex >= 0) {
    lines[enabledIndex] = 'enabled = true'
  } else {
    lines.splice(sectionIndex + 1, 0, 'enabled = true')
  }
  return lines.join('\n')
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

const stagedConfigPath = join(stagedSupabaseRoot, 'config.toml')
const stagedConfig = await readFile(stagedConfigPath, 'utf8')
await writeFile(stagedConfigPath, enableStagedMigrations(stagedConfig), 'utf8')

const stagedMigrationDirectory = join(stagedSupabaseRoot, 'migrations')
await mkdir(stagedMigrationDirectory, { recursive: true })

for (const entry of entries) {
  const source = join(MIGRATION_DIRECTORY, entry.file)
  const target = join(stagedMigrationDirectory, entry.version + '_' + entry.file)
  const contents = await readFile(source)
  await writeFile(target, contents, { flag: 'wx' })
}

// Preserve already-applied production-only history entries so the Supabase CLI
// can compare local and remote histories. Do not add a sentinel when a canonical
// migration already owns the same version: Supabase keys migration history by
// version, so both files would collide in a clean local bootstrap.
const canonicalVersions = new Set(entries.map((entry) => entry.version))
const historyOnlyMarkers = REMOTE_APPLIED_MIGRATION_MARKERS.filter((marker) => !canonicalVersions.has(marker.version))

for (const marker of historyOnlyMarkers) {
  const target = join(stagedMigrationDirectory, marker.version + '_' + marker.name + '.sql')
  const contents = [
    '-- History-only sentinel for a migration already recorded in production.',
    '-- Original SQL is not present in the canonical repository; do not bootstrap from this marker.',
    'select 1;',
    '',
  ].join('\n')
  await writeFile(target, contents, { flag: 'wx' })
}

console.log('Materialized ' + entries.length + ' verified canonical Tikora migrations and ' + historyOnlyMarkers.length + ' production-history sentinels.')
console.log('History-only sentinels are skipped by Supabase because their versions are already applied; they do not replace canonical SQL.')
console.log('The pending out-of-order canonical migration 190 remains included for --include-all production application.')
console.log('This staging directory is temporary; do not commit it.')
