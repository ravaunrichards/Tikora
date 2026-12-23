import { existsSync, readFileSync } from 'node:fs'

const sensitive = /(SECRET|SERVICE_ROLE|PRIVATE|JWT|TOKEN|PASSWORD|API_SECRET|SIGNING_KEY)/i
const publicKey = /(PUBLISHABLE|PUBLIC_ANON|ANON_KEY)/i
const configured = new Map(Object.entries(process.env))

for (const file of ['.env', '.env.local', '.env.production', '.env.production.local']) {
  if (!existsSync(file)) continue
  for (const line of readFileSync(file, 'utf8').split(/\\r?\\n/)) {
    const match = line.match(/^\\s*(?:export\\s+)?([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.*)\\s*$/)
    if (match) configured.set(match[1], match[2].replace(/^["']|["']$/g, '').trim())
  }
}

const exposedSecrets = [...configured.entries()]
  .filter(([key, value]) => key.startsWith('VITE_') && sensitive.test(key) && !publicKey.test(key) && String(value ?? '').trim() !== '')
  .map(([key]) => key)

if (exposedSecrets.length) {
  console.error('Refusing to build: secret-type VITE_ variables must never be exposed to browser code: ' + exposedSecrets.join(', '))
  process.exit(1)
}

console.log('Client environment check passed: no populated secret-type VITE_ variables found.')
