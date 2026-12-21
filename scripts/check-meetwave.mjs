import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const ui = read('src/MeetWave.tsx')
const app = read('src/App.tsx')
const client = read('src/lib/api.ts')
const gateway = read('infrastructure/rebuild-v2/src/server.js')

const checks = [
  ['MeetWave screen remains registered in Tikora navigation', app.includes("id: 'meetwave', icon: 'video', label: 'MeetWave'") && app.includes('<MeetWave onClose')],
  ['MeetWave is rendered natively with no external iframe', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('<iframe') && !ui.includes('meetwave-web.onrender.com')],
  ['MeetWave uses the existing Tikora session and does not request a second login', ui.includes('supabase.auth.getUser()') && client.includes('supabase.auth.getSession()') && !ui.includes('signInWithPassword')],
  ['MeetWave UI does not display the account email', !/user\.email|profileEmail|email\s*\}/i.test(ui)],
  ['MeetWave meeting creation sends an idempotency key', ui.includes("crypto.randomUUID()") && client.includes('idempotency-key')],
  ['Gateway proxies MeetWave requests to the dedicated MeetWave API', gateway.includes('url.pathname==="/v1/meetwave"') && gateway.includes('MEETWAVE_API_URL') && gateway.includes('MEETWAVE_SUPABASE_PUBLISHABLE_KEY')],
  ['MeetWave uses the shared authenticated Tikora gateway instead of a second auth client', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('createClient(')],
]
for (const [label, ok] of checks) assert.ok(ok, label)
console.log('MeetWave native integration contract checks passed: ' + checks.length)
