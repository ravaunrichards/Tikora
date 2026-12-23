import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const edge = readFileSync(new URL('../supabase/functions/system-recovery/index.ts', import.meta.url), 'utf8')
const manifest = JSON.parse(readFileSync(new URL('../supabase/functions/deploy-manifest.json', import.meta.url), 'utf8'))
const config = readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8')
const admin = readFileSync(new URL('../src/DiagnosticsCentre.tsx', import.meta.url), 'utf8')
const standalone = readFileSync(new URL('../environment-test-centre/src/main.js', import.meta.url), 'utf8')

test('system recovery is deployed and gateway JWT verification delegates to auth.getUser', () => {
  assert.ok(manifest.includes('system-recovery'))
  assert.match(config, /\[functions\.system-recovery\][\s\S]*?verify_jwt = false/)
  assert.match(edge, /\.auth\.getUser\(\)/)
  assert.match(edge, /grant\?\.role !== 'super_admin'/)
})

test('recovery inventory is restricted to the TIKORA main repository', () => {
  assert.match(edge, /https:\/\/github\.com\/ravaunrichards\/tikora/)
  assert.match(edge, /normalizedRepo\(service\.repo\) === TIKORA_REPO/)
})

test('only confirmed suspended services can be resumed', () => {
  assert.match(edge, /service\.suspended === true/)
  assert.match(edge, /\/resume/)
  assert.match(edge, /if \(!suspended\)/)
})

test('only recognized failed deployments can be retried without clearing cache', () => {
  assert.match(edge, /FAILED_DEPLOY_STATES/)
  assert.match(edge, /if \(!FAILED_DEPLOY_STATES\.has\(state\)\)/)
  assert.match(edge, /clearCache: 'do_not_clear'/)
})

test('recovery inventory runs the configured Render health check without trusting a deployment request alone', () => {
  assert.match(edge, /async function probeServiceHealth/)
  assert.match(edge, /healthCheckPath/)
  assert.match(edge, /redirect: 'manual'/)
  assert.match(edge, /healthCheck,/)
})

test('batch recovery requires RECOVER_ALL, revalidates every service and records each action separately', () => {
  assert.match(edge, /action === 'execute_all'/)
  assert.match(edge, /body\.confirmation !== 'RECOVER_ALL'/)
  assert.match(edge, /Re-fetch the service immediately before every operation/)
  assert.match(edge, /batch: true/)
  assert.match(admin, /Repair all eligible/)
  assert.match(standalone, /Repair all eligible/)
})

test('mutations require an explicit confirmation and produce an admin audit record', () => {
  assert.match(edge, /body\.confirmation !== 'RECOVER'/)
  assert.match(edge, /tikora_admin_audit_log/)
  assert.match(edge, /system_recovery_/)
})

test('both Admin Centre and standalone Environment Test Centre expose repair actions', () => {
  assert.match(admin, /Inspect recovery options/)
  assert.match(admin, /executeRecovery/)
  assert.match(standalone, /Repair & recovery operations/)
  assert.match(standalone, /executeRecovery/)
})
