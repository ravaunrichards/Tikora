import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const workflow = read('.github/workflows/ci.yml')
const deploy = read('.github/workflows/deploy.yml')
const pkg = JSON.parse(read('package.json'))
const migrations = read('scripts/check-migration-versions.mjs')
const edgeCoverage = read('scripts/check-edge-function-coverage.mjs')

const requiredChecks = [
  'check:phase11-relationships',
  'check:phase12',
  'check:phase13',
  'check:phase14',
  'check:phase15',
  'check:edge-functions',
  'check:supabase-security',
  'check:live-cohost-independent',
  'check:wallet-topups',
  'check:creator-studio',
  'check:dm-privacy',
  'check:gifter-badges',
  'check:account-verification-admin',
]
for (const name of requiredChecks) {
  assert.ok((pkg.scripts[name] ?? '').startsWith('node scripts/check-') && (pkg.scripts[name] ?? '').endsWith('.mjs'), `Missing runnable diagnostic ${name}`)
}
assert.ok(workflow.includes('npm test'), 'CI must execute the automated test suite')
assert.ok(workflow.includes('supabase db reset'), 'CI must apply all migrations to a disposable Supabase database')
assert.ok(workflow.includes('npm run diagnostics'), 'CI must execute the complete repository diagnostic suite')
assert.ok(workflow.includes('deno check'), 'CI must type-check Edge Functions')
assert.ok(workflow.includes('npm run typecheck'), 'CI must type-check the frontend')
assert.ok(workflow.includes('npm run build'), 'CI must build the production frontend')
assert.ok(workflow.includes('node scripts/ui-smoke.mjs'), 'CI must run responsive browser smoke tests')
assert.ok(workflow.includes('phase15/admin-centre-rbac'), 'Phase 16 branch pushes must run CI')
assert.ok(workflow.includes('phase16/platform-integration-release-gate'), 'Phase 16 branch pushes must run CI')
assert.ok(deploy.includes("github.event.workflow_run.conclusion == 'success'"), 'Production deployment must require successful CI')
assert.ok(deploy.includes("github.event.workflow_run.head_branch == 'main'"), 'Pull request branches must never trigger production deployment')
assert.ok(deploy.includes('Database migrations: intentionally not auto-applied'), 'Production database migrations must remain approval-gated')
assert.ok(migrations.includes('versions must be unique'), 'Migration validation must reject duplicate versions')
assert.ok(edgeCoverage.includes('Every Supabase Edge Function must be included in CI Deno checks'), 'Every Edge Function must be covered by Deno checks')
console.log('Phase 16 release-gate coverage passed: tests, disposable database migrations, frontend build/typecheck, diagnostics, Edge Function checks, responsive UI smoke, and guarded production deployment are wired into CI.')
