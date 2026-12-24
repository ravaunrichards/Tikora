import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const edge = readFileSync(new URL('../supabase/functions/system-diagnostics/index.ts', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/152_Enterprise_Autonomous_Diagnostics.sql', import.meta.url), 'utf8')
const workflow = readFileSync(new URL('../.github/workflows/system-diagnostics-schedule.yml', import.meta.url), 'utf8')

test('system diagnostics restricts mutation authority to the service role', () => {
  assert.match(migration, /enable row level security/i)
  assert.match(migration, /revoke all on table[\s\S]*from anon, authenticated/i)
  assert.match(migration, /to service_role/i)
  assert.match(migration, /tikora_system_repair_events/i)
})

test('LIVE lifecycle collector has an explicit event allowlist and rate limit', () => {
  assert.match(edge, /LIVE_EVENT_KEYS\.has\(eventKey\)/)
  assert.match(edge, /count \?\? 0\) >= 40/)
})

test('repair proposals are not executable by the diagnostics endpoint', () => {
  assert.match(edge, /approvalRequiredForAllProposedRepairs: true/)
  assert.match(edge, /repairsExecuted: 0/)
  assert.match(edge, /execution_status: 'not_implemented'/)
})

test('scheduled diagnostics requires a separate constant-time token and never reads incidents', () => {
  assert.match(edge, /TIKORA_DIAGNOSTICS_CRON_TOKEN/)
  assert.match(edge, /constantTimeEquals\(suppliedScheduledToken, scheduledToken\)/)
  assert.match(edge, /action === 'incidents' && !authenticatedUser/)
})

test('scheduled diagnostics is disabled until explicitly enabled and uses a secret header', () => {
  assert.ok(workflow.includes("cron: '*/15 * * * *'"))
  assert.match(workflow, /TIKORA_DIAGNOSTICS_SCHEDULED_ENABLED == 'true'/)
  assert.match(workflow, /secrets\.TIKORA_DIAGNOSTICS_CRON_TOKEN/)
  assert.match(workflow, /x-tikora-diagnostics-token/)
  assert.doesNotMatch(workflow, /SUPABASE_SERVICE_ROLE_KEY/)
})

test('LIVE room consistency honors the ten-minute host reconnect grace', () => {
  assert.match(edge, /const olderThanReconnectGrace = missing\.filter/)
  assert.match(edge, /status: olderThanReconnectGrace > 0 \? 'warning' : 'passed'/)
  assert.match(edge, /within the ten-minute host reconnect grace/)
})

test('repair audit events are append-only and cannot be updated or deleted', () => {
  assert.ok(migration.includes("as $tiko_repair_audit$"))
  assert.ok(migration.includes("$tiko_repair_audit$;"))
  assert.ok(migration.includes('create trigger tikora_system_repair_events_append_only'))
  assert.ok(migration.includes('before update or delete on public.tikora_system_repair_events'))
  assert.ok(migration.includes('grant select, insert on table public.tikora_system_repair_events to service_role'))
  const grantStart = migration.toLowerCase().indexOf('grant all on table')
  const grantEnd = migration.toLowerCase().indexOf('to service_role;', grantStart)
  assert.ok(grantStart >= 0 && grantEnd > grantStart, 'the baseline service-role grant must be present')
  const broadGrant = migration.slice(grantStart, grantEnd)
  assert.equal(broadGrant.includes('tikora_system_repair_events'), false)
})


test('render failures use a separate authenticated and bounded telemetry path', () => {
  assert.match(edge, /action === 'render_error'/)
  assert.match(edge, /root_render_failed/)
  assert.match(edge, /live_screen_render_failed/)
  assert.match(edge, /sessionLimit\.count \?\? 0\) >= 3/)
  assert.match(edge, /actorLimit\.count \?\? 0\) >= 5/)
  assert.match(edge, /room_id: null/)
  assert.match(edge, /safeDiagnosticText/)
})

test('render diagnostic sanitization removes tokens and caps captured stacks', () => {
  assert.match(edge, /REDACTED_JWT/)
  assert.match(edge, /REDACTED_KEY/)
  assert.match(edge, /safeDiagnosticText\(raw\[key\], 4000\)/)
})
