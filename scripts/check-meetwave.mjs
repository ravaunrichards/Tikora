import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const ui = read('src/MeetWave.tsx')
const css = read('src/meetwave.css')
const app = read('src/App.tsx')
const client = read('src/lib/api.ts')
const api = read('supabase/functions/meetwave-api/index.ts')
const cleanup = read('supabase/functions/cleanup-stale-meetwave-rooms/index.ts')

const checks = [
  ['MeetWave stale-room cleanup validates the Vault-backed token before privileged access', cleanup.includes('x-tikora-cleanup-token') && cleanup.includes('verify_tikora_live_room_cleanup_secret') && cleanup.includes('secret.length !== 64')],
  ['MeetWave cleanup preserves active LiveKit participants and rechecks before room closure', cleanup.includes('livekit.listParticipants') && cleanup.includes('Recheck LiveKit immediately before closure') && cleanup.includes('INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000')],
  ['MeetWave cleanup reconciles meeting, participant and audit records', cleanup.includes('from("mw_meetings")') && cleanup.includes('from("mw_participants")') && cleanup.includes('from("mw_meeting_audit")')],
  ['MeetWave API accepts the screen action names for listing and creating meetings', api.includes("list_meetings:'list'") && api.includes("create_meeting:'create'")],
  ['MeetWave personal meeting-list clearing is account-scoped and recoverable', api.includes("mw_meeting_list_state") && api.includes("action === 'hide_meetings'") && api.includes("action === 'restore_meetings'") && api.includes("action === 'hide_all_meetings'") && api.includes("action === 'restore_all_meetings'")],
  ['MeetWave list clearing does not delete or cancel the shared meeting record', api.includes("from('mw_meeting_list_state').upsert") && api.includes("from('mw_meeting_list_state').delete") && !api.includes("from('mw_meetings').delete().eq('id', meetingId)")],
  ['MeetWave meeting list has search, status filtering, selection, archive recovery and bounded scrolling', ui.includes('meetingSearch') && ui.includes('meetingStatus') && ui.includes('selectedMeetingIds') && ui.includes('showHiddenMeetings') && ui.includes('Clear entire list') && css.includes('max-height:clamp(180px,38vh,430px)') && css.includes('overflow-y:auto')],
  ['MeetWave API uses the deployed consolidated mw_* schema', api.includes("from('mw_meetings')") && api.includes("from('mw_participants')") && api.includes("from('mw_meeting_messages')")],
  ['MeetWave API implements participant, poll, Q&A, reaction and waiting-room actions', ['list_participants','list_polls','list_questions','send_reaction','raise_hand','admit_participant','deny_participant','create_poll','ask_question','vote_poll','vote_question'].every(action => api.includes("action === '" + action + "'") || api.includes("action === '" + action + "' ||"))],
  ['MeetWave API resolves meeting detail and ID-based joins safely', api.includes("action === 'get_meeting'") && api.includes("action === 'join_meeting'") && api.includes("mw_join_meeting") && api.includes("mw_meetings") && api.includes("mw_participants")],
  ['MeetWave standalone invitation acceptance is authenticated, one-time and account-bound', api.includes("action === 'accept_invitation'") && api.includes(".eq('token_hash', tokenHash)") && api.includes("invitee_email") && api.includes("status: 'accepted'")],
  ['MeetWave waiting-room polling, raised hands and reactions use the canonical schema', api.includes("action === 'get_waiting_status'") && api.includes("action === 'list_hands'") && api.includes("action === 'list_reactions'") && api.includes("mw_hand_raises") && api.includes("mw_meeting_reactions")],
  ['MeetWave co-host promotion synchronizes access and participant roles', api.includes("action === 'promote_cohost'") && api.includes("role: 'co_host'") && api.includes("participant.promoted_to_co_host")],
  ['MeetWave participant removal accepts both standalone and native UI field names', api.includes("body.userSubject==='string'?body.userSubject:(typeof body.participantId")],
  ['MeetWave screen remains registered in Tikora navigation', app.includes("id: 'meetwave', icon: 'meetwave', label: 'MeetWave'") && app.includes('<MeetWave onClose')],
  ['MeetWave is rendered natively with no external iframe', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('<iframe') && !ui.includes('meetwave-embedded-frame')],
  ['MeetWave uses the existing Tikora session and does not request a second login', ui.includes('supabase.auth.getUser()') && client.includes('supabase.auth.getSession()') && !ui.includes('signInWithPassword')],
  ['MeetWave UI does not display the account email or expose a second logout action', !/\{\s*(?:user|profile)\??\.email\s*\}/i.test(ui) && !ui.includes('signOut(') && !ui.includes('Sign out')],
  ['MeetWave meeting creation sends an idempotency key', ui.includes("crypto.randomUUID()") && client.includes('idempotency-key')],
  ['MeetWave uses the canonical Supabase Edge Function and the existing Tikora session on every frontend', ui.includes("tikoraApi<T>('/v1/meetwave'") && !ui.includes('createClient(') && client.includes("if (path === '/v1/meetwave') return invokeFunction<T>('meetwave-api'") && client.includes("'idempotency-key': options.idempotencyKey")],
]
for (const [label, ok] of checks) assert.ok(ok, label)
console.log('MeetWave native integration contract checks passed: ' + checks.length)
