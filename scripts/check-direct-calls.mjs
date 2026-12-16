import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261216051036_030_direct_calls.sql')
const component = read('src/CallCenter.tsx')
const token = read('supabase/functions/livekit-token/index.ts')
const app = read('src/App.tsx')
const css = read('src/styles.css')

const checks = [
  ['call table is RLS protected', /create table if not exists public\.tikora_calls/.test(migration) && /enable row level security/.test(migration)],
  ['call reads are participant scoped', /auth\.uid\(\).*in \(caller_id, callee_id\)/s.test(migration)],
  ['call lifecycle RPCs exist', /start_tikora_call/.test(migration) && /respond_tikora_call/.test(migration) && /end_tikora_call/.test(migration)],
  ['muted calls are enforced before call delivery', /apply_tikora_muted_call_preference/.test(migration) && /muted_calls = true/.test(migration)],
  ['call updates are published to Realtime', /alter publication supabase_realtime add table public\.tikora_calls/.test(migration)],
  ['inbox exposes audio and video call actions', /Audio call/.test(component) && /Video call/.test(component)],
  ['incoming calls can be answered or declined', /respond_tikora_call/.test(component) && /Answer/.test(component) && /Decline/.test(component)],
  ['active calls support media controls and hang-up', /setMicrophoneEnabled/.test(component) && /setCameraEnabled/.test(component) && /end_tikora_call/.test(component)],
  ['call tokens require an authenticated participant', /call\.caller_id, call\.callee_id/.test(token) && /call\.status === 'accepted' \|\| \(call\.status === 'ringing' && isCaller\)/.test(token) && /Only the caller may join while ringing/.test(token)],
  ['App mounts the global call center', /import CallCenter from '\.\/CallCenter'/.test(app) && /<CallCenter/.test(app)],
  ['Inbox suggests creators through the existing follow workflow', /Suggested accounts/.test(app) && /toggleFollow\(creator\.id\)/.test(app)],
  ['responsive call overlay styles exist', /tikora-call-backdrop/.test(css) && /tikora-call-video/.test(css)],
]
let failed = false
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label)
  if (!passed) failed = true
}
if (failed) process.exit(1)
console.log('Verified ' + checks.length + ' direct-calling integration checks.')
