import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/DiagnosticsCentre.tsx', import.meta.url), 'utf8')
const admin = readFileSync(new URL('../src/AdminCentre.tsx', import.meta.url), 'utf8')
const checks = [
  ['diagnostics tab is registered', /id: 'diagnostics', label: 'System Health & Diagnostics'/.test(admin)],
  ['diagnostics screen is mounted', /tab === 'diagnostics' && <DiagnosticsCentre \/>/.test(admin)],
  ['read-only protected database check exists', /rpc\('admin_get_dashboard'\)/.test(source)],
  ['sensitive tokens are redacted', /redacted token/.test(source) && /service.role.key/.test(source)],
  ['report export is implemented', /exportReport/.test(source) && /application\/json/.test(source)],
  ['unsafe repair operations are explicitly excluded', /do not restart services/.test(source)],
]
const failed = checks.filter(([, ok]) => !ok)
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`)
if (failed.length) process.exit(1)
