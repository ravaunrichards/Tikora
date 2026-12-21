import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261221140000_meetwave_core.sql')
const api = read('supabase/functions/meetwave-api/index.ts')
const ui = read('src/MeetWave.tsx')
const app = read('src/App.tsx')
const client = read('src/lib/api.ts')
const gateway = read('infrastructure/rebuild-v2/src/server.js')
const standalone = read('apps/web/app.js')

const checks = [
  ['MeetWave uses its dedicated meeting schema', /create table if not exists public\\.mw_meetings/.test(migration) && /mw_meeting_access/.test(migration)],
  ['MeetWave API validates the Tikora bearer token server-side', /async function authenticate/.test(api) && /auth\\/v1\\/user/.test(api) && /A Tikora access token is required/.test(api)],
  ['LiveKit secrets remain server-only', /Deno\\.env\\.get\\("LIVEKIT_API_SECRET"\\)/.test(api) && !/LIVEKIT_API_SECRET/.test(ui)],
  ['MeetWave API supports core meeting and collaboration actions', ['create_meeting','list_meetings','get_meeting','get_meeting_by_code','join_meeting','end_meeting','list_participants','send_message','list_messages','create_poll','vote_poll','list_polls','ask_question','list_questions','vote_question','send_reaction','raise_hand','list_hands','list_waiting_room','admit_participant','deny_participant'].every(action => api.includes('case "' + action + '"'))],
  ['MeetWave screen remains registered in Tikora navigation', /id: 'meetwave', icon: 'video', label: 'MeetWave'/.test(app) && /<MeetWave onClose/.test(app)],
  ['MeetWave is rendered natively with no external iframe', /tikoraApi<T>\\('\/v1\/meetwave'/.test(ui) && !/<iframe/.test(ui) && !/meetwave-web\\.onrender\\.com/.test(ui)],
  ['MeetWave uses the existing Tikora session and passes an idempotency key for meeting creation', /supabase\\.auth\\.getUser\\(\\)/.test(ui) && /supabase\\.auth\\.getSession\\(\\)/.test(client) && /idempotencyKey/.test(client)],
  ['MeetWave UI does not display the account email', !/user\\.email|profileEmail|email\\s*\\}/i.test(ui)],
  ['Gateway proxies MeetWave requests to the dedicated MeetWave API', /url\\.pathname===\"\\/v1\\/meetwave\"/.test(gateway) && /MEETWAVE_API_URL/.test(gateway) && /MEETWAVE_SUPABASE_PUBLISHABLE_KEY/.test(gateway)],
  ['Standalone MeetWave retains its independent sign-in flow', /signInWithPassword/.test(standalone) && /if \\(embeddedInTikora\\)/.test(standalone)],
  ['MeetWave standalone website and Tikora integration share the same API service', /meetwave-api/.test(standalone) && /MEETWAVE_API_URL/.test(gateway)],
]
for (const [label, ok] of checks) assert.ok(ok, label)
console.log('MeetWave native integration contract checks passed: ' + checks.length)
