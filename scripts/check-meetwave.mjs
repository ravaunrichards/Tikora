import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const ui = read('src/MeetWave.tsx')
const app = read('src/App.tsx')
const client = read('src/lib/api.ts')
const api = read('supabase/functions/meetwave-api/index.ts')

const checks = [
  ['MeetWave API accepts the screen action names for listing and creating meetings', api.includes("list_meetings: 'list'") && api.includes("create_meeting: 'create'")],
  ['MeetWave API resolves meeting detail and ID-based joins safely', api.includes("action === 'get_meeting'") && api.includes("action === 'join_meeting'") && api.includes("meetwave_join_meeting")],
  ['MeetWave screen remains registered in Tikora navigation', app.includes("id: 'meetwave', icon: 'meetwave', label: 'MeetWave'") && app.includes('<MeetWave onClose')],
  ['MeetWave is rendered natively with no external iframe', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('<iframe') && !ui.includes('meetwave-embedded-frame')],
  ['MeetWave uses the existing Tikora session and does not request a second login', ui.includes('supabase.auth.getUser()') && client.includes('supabase.auth.getSession()') && !ui.includes('signInWithPassword')],
  ['MeetWave UI does not display the account email or expose a second logout action', !/\{\s*(?:user|profile)\??\.email\s*\}/i.test(ui) && !ui.includes('signOut(') && !ui.includes('Sign out')],
  ['MeetWave meeting creation sends an idempotency key', ui.includes("crypto.randomUUID()") && client.includes('idempotency-key')],
  ['MeetWave uses the shared authenticated Tikora gateway instead of a second auth client', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('createClient(') && client.includes('VITE_TIKORA_API_URL')],
]
for (const [label, ok] of checks) assert.ok(ok, label)
console.log('MeetWave native integration contract checks passed: ' + checks.length)
