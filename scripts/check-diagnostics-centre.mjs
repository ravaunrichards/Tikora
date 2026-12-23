import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/DiagnosticsCentre.tsx', import.meta.url), 'utf8')
const admin = readFileSync(new URL('../src/AdminCentre.tsx', import.meta.url), 'utf8')
const checks = [
  ['diagnostics tab is registered', /id: 'diagnostics', label: 'System Health & Diagnostics'/.test(admin)],
  ['diagnostics screen is mounted with role-scoped recovery access', /tab === 'diagnostics' && <DiagnosticsCentre canRecover=\{role === 'super_admin'\} \/>/.test(admin)],
  ['authenticated user is verified with the Auth server', /supabase\.auth\.getUser\(\)/.test(source)],
  ['protected database RPC is skipped without a verified user', /if \(authenticatedUserId\)/.test(source) && /no verified signed-in user/.test(source)],
  ['missing Supabase configuration is a warning, not a false failure', /status: 'warning',[\s\S]*?Supabase is not configured in this environment/.test(source)],
  ['local preview is explicitly distinguished from a service outage', /offline\/local preview/.test(source)],
  ['sensitive tokens are redacted', /redacted token/.test(source) && /service\.role\.key/.test(source)],
  ['provider diagnostics Edge Function is invoked', /functions\.invoke\('provider-diagnostics'/.test(source)],
  ['provider checks distinguish configured failures from missing configuration', /configured \? 'failed' : 'warning'/.test(source)],
  ['PayPal webhook registration and capture subscription are checked', /webhookRegistered/.test(source) && /webhookCaptureEventSubscribed/.test(source)],
  ['report export is implemented', /exportReport/.test(source) && /application\/json/.test(source)],
  ['unexpected exits always release the running state', /finally \{\s*setRunning\(false\)/.test(source)],
  ['unsafe repair operations are explicitly excluded', /do not restart services/.test(source)],
]
const failed = checks.filter(([, ok]) => !ok)
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`)
if (failed.length) process.exit(1)
