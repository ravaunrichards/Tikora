import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/208_Tikora_Group_Calls.sql')
const manifest = JSON.parse(read('supabase/migration-manifest.json'))
const component = read('src/GroupCallCenter.tsx')
const app = read('src/App.tsx')
const token = read('supabase/functions/livekit-token/index.ts')
const types = read('src/types/database.types.ts')

const entry = manifest.entries.find((item) => item.file === '208_Tikora_Group_Calls.sql')
const readHelper = migration.slice(
  migration.indexOf('create or replace function public.can_read_tikora_group_call'),
  migration.indexOf('revoke all on function public.can_read_tikora_group_call'),
)
const checks = [
  ['group call and participant tables exist', /create table if not exists public\.tikora_group_calls/.test(migration) && /create table if not exists public\.tikora_group_call_participants/.test(migration)],
  ['group calls and participant membership enforce row-level security', /alter table public\.tikora_group_calls enable row level security/.test(migration) && /alter table public\.tikora_group_call_participants enable row level security/.test(migration)],
  ['direct client writes are revoked from group call tables', /revoke all on table public\.tikora_group_calls from public, anon, authenticated/.test(migration) && /revoke all on table public\.tikora_group_call_participants from public, anon, authenticated/.test(migration) && !/grant (insert|update|delete)[\s\S]*tikora_group_call/.test(migration)],
  ['group call rows and terminal realtime status remain visible only to recorded participants', /can_read_tikora_group_call/.test(readHelper) && /p\.call_id = p_call_id/.test(readHelper) && /p\.user_id = auth\.uid\(\)/.test(readHelper) && /using \(public\.can_read_tikora_group_call\(id\)\)/.test(migration) && !/p\.status/.test(readHelper)],
  ['group start supports one to seven invitees and an eight-person maximum', /cardinality\(v_invitees\) > 7/.test(migration) && /max_participants smallint not null default 8/.test(migration)],
  ['group start uses ordered advisory locks and rejects blocked or busy accounts', /pg_advisory_xact_lock/.test(migration) && /public\.is_tikora_user_blocked\(v_user_id\)/.test(migration) && /already on another call/.test(migration)],
  ['group call invitations can only be added by the active host and respect capacity', /host_id = v_host_id/.test(migration) && /This group call has reached its participant limit/.test(migration) && /invite_tikora_group_call_participants/.test(migration)],
  ['group call answer requires an invitation and accepts the participant before media access', /respond_tikora_group_call/.test(migration) && /v_status <> 'invited'/.test(migration) && /status = 'accepted'/.test(migration)],
  ['group host can end the room for everyone', /end_tikora_group_call/.test(migration) && /host_id = v_host_id/.test(migration) && /status = 'ended'/.test(migration)],
  ['existing account block RPC removes blocked group participants or ends calls hosted by blocked accounts', /create or replace function public\.block_tikora_user/.test(migration) && /update public\.tikora_group_call_participants target/.test(migration) && /g\.host_id = p_blocked_id/.test(migration) && /status = 'ended'/.test(migration)],
  ['group invitation acceptance rechecks the host/member block relationship', /if public\.is_tikora_user_blocked\(v_host_id\)/.test(migration) && /This group call is no longer available/.test(migration)],
  ['group call invitations create private Activity Center notifications', /create_tikora_group_call_invitation_notification/.test(migration) && /user_notifications/.test(migration) && /incoming_group_call/.test(migration)],
  ['one-to-one calls are blocked while a user is invited or active in a group call', /create or replace function public\.start_tikora_call/.test(migration) && /tikora_group_call_participants/.test(migration) && /This user is already on another call/.test(migration)],
  ['LiveKit group tokens require a caller membership and accepted invitation', /groupCallId/.test(token) && /tikora_group_call_participants/.test(token) && /membership\.status === 'accepted'/.test(token) && /groupCall\.status === 'active'/.test(token)],
  ['LiveKit group token keeps invitation acceptance separate from one-to-one tokens', /if \(callId && groupCallId\)/.test(token) && /Accept the group call invitation before joining the media room/.test(token)],
  ['LiveKit token rechecks blocks between the caller and every accepted group member', /acceptedMembers/.test(token) && /supabase\.rpc\('is_tikora_user_blocked'/.test(token) && /A blocked account is participating in this call/.test(token)],
  ['GroupCallCenter supports create, answer/decline, add members and leave/end', /start_tikora_group_call/.test(component) && /respond_tikora_group_call/.test(component) && /invite_tikora_group_call_participants/.test(component) && /end_tikora_group_call/.test(component)],
  ['group calls expose camera switching and local/remote screen sharing', /switchActiveDevice\('videoinput'/.test(component) && /restartTrack\(\{ facingMode/.test(component) && /setScreenShareEnabled/.test(component) && /Track.Source.ScreenShare/.test(component) && /tikora-group-shared-screen/.test(component)],
  ['participants can answer invitations added to an already active group call', /\['ringing', 'active'\]\.includes\(call\.status\)/.test(component) && /member\.status === 'invited'/.test(component)],
  ['active group-call audio uses the Android speaker, earpiece and Bluetooth route bridge', /getNativeTikoraCallAudioRoutes/.test(component) && /setNativeTikoraCallAudioRoute/.test(component) && /tikora-group-audio-route/.test(component)],
  ['host end events disconnect remote participant rooms through Realtime', /payload\.new as \{ id\?: string; status\?: string \}/.test(component) && /updatedCall\.status === 'ended'/.test(component) && /void leaveRoom\(\)/.test(component)],
  ['blocked or removed participants disconnect their own group room on membership Realtime updates', /updatedMember\.user_id === session\.user\.id/.test(component) && /updatedMember\.status === 'left'/.test(component) && /void leaveRoom\(\)/.test(component)],
  ['GroupCallCenter keeps the media room global, minimizable and multi-participant', /<GroupCallCenter/.test(app) && /setMinimized\(true\)/.test(component) && /TrackSubscribed/.test(component) && /participant\.identity/.test(component)],
  ['generated Supabase types include group call tables and RPCs', /tikora_group_calls: \{/.test(types) && /tikora_group_call_participants: \{/.test(types) && /start_tikora_group_call: \{/.test(types) && /invite_tikora_group_call_participants: \{/.test(types)],
  ['migration 208 is registered sequentially with later phone migrations', entry?.sequence === 208 && manifest.entries.find((item) => item.file === '209_Tikora_Calendar_And_Shared_Calendars.sql')?.sequence === 209 && manifest.entries.find((item) => item.file === '210_Tikora_Modes_And_Routines.sql')?.sequence === 210 && manifest.entries.at(-1)?.sequence >= 210],
]

let failed = false
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label)
  if (!passed) failed = true
}
if (failed) process.exit(1)
console.log('Verified ' + checks.length + ' Tikora group-call security and integration checks.')
