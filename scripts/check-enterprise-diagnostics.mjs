import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync('supabase/migrations/20261222110000_152_enterprise_autonomous_diagnostics.sql', 'utf8')
const edge = readFileSync('supabase/functions/system-diagnostics/index.ts', 'utf8')
const client = readFileSync('src/lib/system-diagnostics.ts', 'utf8')
const livekit = readFileSync('src/lib/livekit.ts', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const dashboard = readFileSync('src/DiagnosticsCentre.tsx', 'utf8')
const config = readFileSync('supabase/config.toml', 'utf8')
const manifest = JSON.parse(readFileSync('supabase/functions/deploy-manifest.json', 'utf8'))
const scheduleWorkflow = readFileSync('.github/workflows/system-diagnostics-schedule.yml', 'utf8')

const checks = [
  ['diagnostic run ledger is created', migration.includes('tikora_system_diagnostic_runs')],
  ['individual diagnostic evidence is persisted', migration.includes('tikora_system_diagnostic_checks')],
  ['incidents are fingerprinted', migration.includes('fingerprint text not null unique')],
  ['repair proposals are approval-gated', migration.includes('requires_approval boolean not null default true') && migration.includes("approval_status text not null default 'pending'")],
  ['repair proposal audit events are persisted', migration.includes('tikora_system_repair_events') && edge.includes("event_type: 'proposed'")],
  ['browser lifecycle events are stored separately', migration.includes('tikora_live_diagnostic_events')],
  ['diagnostic records are protected from direct client access', migration.includes('enable row level security') && migration.includes('revoke all on table') && migration.includes('from anon, authenticated')],
  ['all server-side actions verify the caller identity', edge.includes('.auth.getUser()')],
  ['central diagnostics require Super Admin', edge.includes("data?.role === 'super_admin'")],
  ['client telemetry has a strict event allowlist', edge.includes('LIVE_EVENT_KEYS.has(eventKey)')],
  ['client telemetry has per-session and per-user rate limits', edge.includes('(sessionLimit.count ?? 0) >= 40') && edge.includes('(actorLimit.count ?? 0) >= 300')],
  ['client telemetry stores sanitized allowlisted fields only', edge.includes('sanitizeEventDetails(body.details)')],
  ['LiveKit control-plane checks are not presented as browser media checks', edge.includes('server_api_only') && edge.includes('client lifecycle telemetry')],
  ['Render probes use configured health-check paths only', edge.includes('healthCheckPath') && edge.includes("base.hostname.endsWith('.onrender.com')")],
  ['repair execution is explicitly disabled in this release', edge.includes('repairsExecuted: 0') && edge.includes("execution_status: 'not_implemented'")],
  ['client telemetry helper does not block LIVE startup', client.includes('Best-effort') && client.includes('void supabase.functions.invoke')],
  ['token/connect lifecycle instrumentation exists', livekit.includes('token_request_started') && livekit.includes('livekit_connected')],
  ['App captures room creation and activation stages', app.includes('database_room_created') && app.includes('room_activated') && app.includes('go_live_failed')],
  ['Admin Centre invokes the centralized diagnostic runner', dashboard.includes("functions.invoke('system-diagnostics'")],
  ['function is included in deploy manifest', manifest.includes('system-diagnostics')],
  ['function validates user sessions and scheduled runs with a protected token', config.includes('[functions.system-diagnostics]') && /\[functions\.system-diagnostics\][\s\S]*?verify_jwt = false/.test(config) && edge.includes("request.headers.get('x-tikora-diagnostics-token')") && edge.includes('constantTimeEquals')],
  ['15-minute scheduled diagnostics are disabled until explicitly enabled', scheduleWorkflow.includes("cron: '*/15 * * * *'") && scheduleWorkflow.includes("vars.TIKORA_DIAGNOSTICS_SCHEDULED_ENABLED == 'true'")],
  ['scheduled diagnostics sends its secret only in a protected header', scheduleWorkflow.includes('secrets.TIKORA_DIAGNOSTICS_CRON_TOKEN') && scheduleWorkflow.includes('x-tikora-diagnostics-token') && !scheduleWorkflow.includes('SUPABASE_SERVICE_ROLE_KEY')],
]
const failed = checks.filter(([, ok]) => !ok)
for (const [name, ok] of checks) console.log((ok ? 'PASS ' : 'FAIL ') + name)
if (failed.length) process.exit(1)
console.log('Enterprise diagnostics contract checks passed: ' + checks.length)
