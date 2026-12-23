import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const ui = read('src/MeetWave.tsx')
const app = read('src/App.tsx')
const client = read('src/lib/api.ts')
const api = read('supabase/functions/meetwave-api/index.ts')

const checks = [
  ['MeetWave API accepts the screen action names for listing and creating meetings', api.includes("list_meetings:'list'") && api.includes("create_meeting:'create'")],
  ['MeetWave API uses the deployed consolidated mw_* schema', api.includes("from('mw_meetings')") && api.includes("from('mw_participants')") && api.includes("from('mw_meeting_messages')")],
  ['MeetWave API implements participant, poll, Q&A, reaction and waiting-room actions', ['list_participants','list_polls','list_questions','send_reaction','raise_hand','admit_participant','deny_participant','create_poll','ask_question','vote_poll','vote_question'].every(action => api.includes("action === '" + action + "'") || api.includes("action === '" + action + "' ||"))],
  ['MeetWave API resolves meeting detail and ID-based joins safely', api.includes("action === 'get_meeting'") && api.includes("action === 'join_meeting'") && api.includes("mw_join_meeting") && api.includes("mw_meetings") && api.includes("mw_participants")],
  ['MeetWave screen remains registered in Tikora navigation', app.includes("id: 'meetwave', icon: 'meetwave', label: 'MeetWave'") && app.includes('<MeetWave onClose')],
  ['MeetWave is rendered natively with no external iframe', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('<iframe') && !ui.includes('meetwave-embedded-frame')],
  ['MeetWave uses the existing Tikora session and does not request a second login', ui.includes('supabase.auth.getUser()') && client.includes('supabase.auth.getSession()') && !ui.includes('signInWithPassword')],
  ['MeetWave UI does not display the account email or expose a second logout action', !/\{\s*(?:user|profile)\??\.email\s*\}/i.test(ui) && !ui.includes('signOut(') && !ui.includes('Sign out')],
  ['MeetWave meeting creation sends an idempotency key', ui.includes("crypto.randomUUID()") && client.includes('idempotency-key')],
  ['MeetWave uses the canonical Supabase Edge Function and the existing Tikora session on every frontend', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('createClient(') && client.includes("if (path === '/v1/meetwave') return invokeFunction<T>('meetwave-api'") && client.includes("'idempotency-key': options.idempotencyKey")],
]
for (const [label, ok] of checks) assert.ok(ok, label)
console.log('MeetWave native integration contract checks passed: ' + checks.length)
