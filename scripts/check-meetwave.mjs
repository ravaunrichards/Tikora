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
  ['MeetWave uses its dedicated meeting schema', migration.includes('create table if not exists public.mw_meetings') && migration.includes('mw_meeting_access')],
  ['MeetWave API validates the Tikora bearer token server-side', api.includes('async function authenticate') && api.includes('/auth/v1/user') && api.includes('A Tikora access token is required')],
  ['LiveKit secrets remain server-only', api.includes('LIVEKIT_API_SECRET') && !ui.includes('LIVEKIT_API_SECRET')],
  ['MeetWave API supports core meeting and collaboration actions', ['create_meeting','list_meetings','get_meeting','get_meeting_by_code','join_meeting','end_meeting','list_participants','send_message','list_messages','create_poll','vote_poll','list_polls','ask_question','list_questions','vote_question','send_reaction','raise_hand','list_hands','list_waiting_room','admit_participant','deny_participant'].every(action => api.includes('case "' + action + '"'))],
  ['MeetWave screen remains registered in Tikora navigation', app.includes("id: 'meetwave', icon: 'video', label: 'MeetWave'") && app.includes('<MeetWave onClose')],
  ['MeetWave is rendered natively with no external iframe', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('<iframe') && !ui.includes('meetwave-web.onrender.com')],
  ['MeetWave uses the existing Tikora session and passes an idempotency key for meeting creation', ui.includes('supabase.auth.getUser()') && client.includes('supabase.auth.getSession()') && client.includes('idempotencyKey')],
  ['MeetWave UI does not display the account email', !/user\.email|profileEmail|email\s*\}/i.test(ui)],
  ['Gateway proxies MeetWave requests to the dedicated MeetWave API', gateway.includes('url.pathname==="/v1/meetwave"') && gateway.includes('MEETWAVE_API_URL') && gateway.includes('MEETWAVE_SUPABASE_PUBLISHABLE_KEY')],
  ['Standalone MeetWave retains its independent sign-in flow', standalone.includes('signInWithPassword') && standalone.includes('if (embeddedInTikora)')],
  ['MeetWave standalone website and Tikora integration share the same API service', standalone.includes('meetwave-api') && gateway.includes('MEETWAVE_API_URL')],
]
for (const [label, ok] of checks) assert.ok(ok, label)
console.log('MeetWave native integration contract checks passed: ' + checks.length)
