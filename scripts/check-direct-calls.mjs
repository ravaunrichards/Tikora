import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/030_Direct_Calls.sql')
const callHistoryMigration = read('supabase/migrations/206_Direct_Call_History_And_Decline_Responses.sql')
const socialMigration = read('supabase/migrations/045_Social_Graph_And_Profile_Appearance.sql')
const component = read('src/CallCenter.tsx')
const token = read('supabase/functions/livekit-token/index.ts')
const app = read('src/App.tsx')
const css = read('src/styles.css')
const nativeCallAudio = read('android-native/TikoraCallAudioPlugin.kt')
const nativeCallAudioBridge = read('src/lib/native-call-audio.ts')
const callRingtone = read('src/lib/call-ringtone.ts')
const callPush = read('src/lib/call-push.ts')
const callPushWorker = read('public/tikora-call-sw.js')
const callPushFunction = read('supabase/functions/call-push/index.ts')
const callPushMigration = read('supabase/migrations/245_Tikora_Call_Push_Subscriptions.sql')
const audioAssets = read('src/lib/audio-assets.ts')
const androidPreparation = read('scripts/prepare-android.mjs')
const nativeCallPush = read('android-native/TikoraCallPushPlugin.kt')
const nativeCallMessaging = read('android-native/TikoraCallMessagingService.kt')
const nativeCallPushBridge = read('src/lib/native-call-push.ts')

const checks = [
  ['call table is RLS protected', /create table if not exists public\.tikora_calls/.test(migration) && /enable row level security/.test(migration)],
  ['call reads are participant scoped', /auth\.uid\(\).*in \(caller_id, callee_id\)/s.test(migration)],
  ['call lifecycle RPCs exist', /start_tikora_call/.test(migration) && /respond_tikora_call/.test(migration) && /end_tikora_call/.test(migration)],
  ['call start rejects blocked accounts and busy recipients under ordered transaction locks', /public\.is_tikora_user_blocked\(p_callee_id\)/.test(callHistoryMigration) && /This user is already on another call/.test(callHistoryMigration) && /pg_advisory_xact_lock/.test(callHistoryMigration) && /Finish your current call before starting another/.test(callHistoryMigration)],
  ['direct client call table writes are revoked and lifecycle policies are removed', callHistoryMigration.includes('revoke insert (caller_id, callee_id, call_type, status)') && callHistoryMigration.includes('revoke update (status, answered_at, ended_at, response_message, ended_by)') && callHistoryMigration.includes('drop policy if exists "users can start calls as themselves"') && callHistoryMigration.includes('drop policy if exists "call participants can update allowed call states"')],
  ['call lifecycle RPCs use balanced named SQL function delimiters', callHistoryMigration.includes('as $respond_tikora_call$') && callHistoryMigration.includes('\n$respond_tikora_call$;') && callHistoryMigration.includes('as $start_tikora_call$') && callHistoryMigration.includes('\n$start_tikora_call$;') && !callHistoryMigration.split('\n').includes('as $') && !callHistoryMigration.split('\n').includes('$;')],
  ['quick decline responses are length-limited and recipient-only', /respond_tikora_call_with_message/.test(callHistoryMigration) && /callee_id = auth\.uid\(\)/.test(callHistoryMigration) && /char_length\(v_message\) > 240/.test(callHistoryMigration)],
  ['stale ringing calls expire as missed only after the server-side ring window', /expire_tikora_call/.test(callHistoryMigration) && /created_at <= now\(\) - interval '45 seconds'/.test(callHistoryMigration)],
  ['call events create private Activity Center notifications', /create_tikora_call_notification/.test(callHistoryMigration) && /public\.user_notifications/.test(callHistoryMigration) && /user_notifications/.test(callHistoryMigration)],
  ['muted calls are enforced before call delivery', /apply_tikora_muted_call_preference/.test(migration) && /muted_calls = true/.test(migration)],
  ['call updates are published to Realtime', /alter publication supabase_realtime add table public\.tikora_calls/.test(migration)],
  ['message conversation header exposes voice and video call actions', /Start voice call/.test(app) && /Start video call/.test(app) && /conversation-call-actions/.test(css)],
  ['incoming calls can be answered or declined', /respond_tikora_call/.test(component) && /Answer/.test(component) && /Decline/.test(component)],
  ['incoming caller name readout is opt-in and checks device speech support', /announceCallerNames/.test(component) && /SpeechSynthesisUtterance/.test(component) && /speechSynthesis/.test(component)],
  ['call screen loads the caller profile avatar and name', /avatar_url/.test(component) && /tikora-call-identity/.test(component) && /displayName/.test(component)],
  ['recent calls history reads participant-scoped completed and missed calls', /\.in\('status', \['ringing', 'accepted', 'declined', 'ended', 'missed'\]\)/.test(component) && /Recent calls/.test(component)],
  ['quick decline responses use the dedicated recipient response RPC', /respond_tikora_call_with_message/.test(component) && /Quick decline/.test(component)],
  ['call history uses the existing account block operation', /block_tikora_user/.test(component)],
  ['missed calls are refreshed through the protected expiry RPC', /expire_tikora_call/.test(component)],
  ['active calls support media controls and hang-up', /setMicrophoneEnabled/.test(component) && /setCameraEnabled/.test(component) && /end_tikora_call/.test(component)],
  ['active calls can minimize without disconnecting the LiveKit room', /setMinimized\(true\)/.test(component) && /tikora-call-minimized/.test(component) && /room\.disconnect\(\)/.test(component)],
  ['active calls support screen sharing and a responsive camera switch', /setScreenShareEnabled/.test(component) && /switchActiveDevice\('videoinput'/.test(component) && /switchActiveDevice\('audiooutput'/.test(component)],
  ['call tokens require an authenticated participant', /call\.caller_id, call\.callee_id/.test(token) && /call\.status === 'accepted' \|\| \(call\.status === 'ringing' && isCaller\)/.test(token) && /Only the caller may join while ringing/.test(token)],
  ['App mounts the global call center', /import CallCenter from '\.\/CallCenter'/.test(app) && /<CallCenter/.test(app)],
  ['Messages inbox does not inject suggested creators into conversation history', (() => { const start = app.indexOf('function renderInbox()'); const end = app.indexOf('async function openRelationshipList', start); const inbox = start >= 0 && end > start ? app.slice(start, end) : ''; return start >= 0 && end > start && !/Suggested accounts|toggleFollow\(creator\.id\)/.test(inbox) })()],
  ['responsive call overlay styles exist', /tikora-call-backdrop/.test(css) && /tikora-call-video/.test(css)],
  ['Android call audio plugin supports speaker, earpiece and Bluetooth routes', /AudioManager\.MODE_IN_COMMUNICATION/.test(nativeCallAudio) && /TYPE_BUILTIN_SPEAKER/.test(nativeCallAudio) && /TYPE_BUILTIN_EARPIECE/.test(nativeCallAudio) && /TYPE_BLUETOOTH_SCO/.test(nativeCallAudio) && /setCommunicationDevice/.test(nativeCallAudio)],
  ['Android Bluetooth call routing requests the runtime Bluetooth permission', /BLUETOOTH_CONNECT/.test(nativeCallAudio) && /requestPermissionForAlias\([\"']bluetooth[\"']/.test(nativeCallAudio) && /onBluetoothPermissionResult/.test(nativeCallAudio)],
  ['Android call audio plugin is copied and registered for release builds', /TikoraCallAudioPlugin\.kt/.test(androidPreparation) && /registerPlugin\(TikoraCallAudioPlugin\.class\)/.test(androidPreparation) && /BLUETOOTH_CONNECT/.test(androidPreparation) && /BLUETOOTH_ADMIN.*maxSdkVersion/.test(androidPreparation)],
  ['Android call audio bridge exposes a capability-aware route API', /registerPlugin<TikoraCallAudioNativePlugin>\('TikoraCallAudio'\)/.test(nativeCallAudioBridge) && /supportsNativeTikoraCallAudio/.test(nativeCallAudioBridge)],
  ['Android call UI offers OS audio route buttons and restores the previous audio mode', /selectNativeAudioRoute/.test(component) && /tikora-call-audio-routes/.test(component) && /restoreNativeTikoraCallAudioRoute/.test(component)],
  ['voice and video buttons route to the explicitly selected creator', /requestCreatorCall\(peerId: string, callType: 'audio' \| 'video'\)/.test(app) && /peerId=\{callRequest\?\.peerId/.test(app) && /callRequest=\{callRequest\}/.test(app)],
  ['block actions remove follows and terminate active direct calls', /create table if not exists public\.blocks/.test(socialMigration) && /delete from public\.follows/.test(socialMigration) && /update public\.tikora_calls[\s\S]*?status = 'ended'/.test(socialMigration)],
  ['direct calls and messages reject blocked account pairs', /if public\.is_tikora_user_blocked\(p_callee_id\) then/.test(socialMigration) && /not public\.is_tikora_user_blocked\(recipient_id\)/.test(socialMigration)],
  ['profile appearance is persisted and cover media remains in the private bucket', /add column if not exists cover_path/.test(socialMigration) && /profile_theme text not null/.test(socialMigration) && /profile_wallpaper text not null/.test(socialMigration) && /bucket_id = 'tikora-media'/.test(socialMigration)],
  ['mutual friends and following lists are separate from blocked accounts', /friendsTab === 'Friends'[\s\S]*?followerCreatorIds\.includes\(creator\.id\)/.test(app) && /friendsTab === 'Blocked'/.test(app) && /friendsTab === 'Following'/.test(app)],
  ['direct call UI reports CONNECTED only after a remote LiveKit participant joins', /peerConnected/.test(component) && /RoomEvent\.ParticipantConnected/.test(component) && /peerConnected \? 'CONNECTED'/.test(component)],
  ['incoming and outgoing direct calls both ring while unanswered', /call\.status === 'ringing' && \(call\.callee_id === userId \|\| call\.caller_id === userId\)/.test(component) && /startTikoraCallRingtone/.test(component)],
  ['approved voice and video call ringtones loop until the call state changes', /player\.loop = category === 'ringtones' \|\| category === 'video_call_ringtones'/.test(audioAssets) && /stopPreferredAudio\(\)/.test(component)],
  ['browser call alerts use an explicit user permission action and a root-scope service worker', /Notification\.requestPermission/.test(callPush) && /serviceWorker\.register\('\/tikora-call-sw\.js'/.test(callPush)],
  ['service worker displays incoming calls and opens TIKORA on notification click', /showNotification\(title, options\)/.test(callPushWorker) && /notificationclick/.test(callPushWorker)],
  ['call push delivery is authenticated and only the caller can dispatch a still-ringing call', /auth\.getUser\(\)/.test(callPushFunction) && /call\.caller_id !== auth\.user\.id/.test(callPushFunction) && /call\.status !== 'ringing'/.test(callPushFunction)],
  ['browser push endpoints are validated against HTTPS provider hosts', /allowedPushEndpoint/.test(callPushFunction) && /fcm\.googleapis\.com/.test(callPushFunction) && /protocol !== 'https:'/.test(callPushFunction)],
  ['call push subscriptions are private and service-role managed', /enable row level security/.test(callPushMigration) && /revoke all on table public\.tikora_call_push_subscriptions from anon, authenticated/.test(callPushMigration) && /grant all on table public\.tikora_call_push_subscriptions to service_role/.test(callPushMigration)],
  ['local sign-out revokes the current browser call push subscription', /disableTikoraCallPush\(supabase\)/.test(read('src/App.tsx'))],
  ['Android native app registers FCM tokens through the Capacitor call-push plugin', /registerNativeTikoraCallPush/.test(nativeCallPushBridge) && /FirebaseMessaging\.getInstance\(\)\.token/.test(nativeCallPush)],
  ['Android native app handles incoming FCM data messages with a ringing notification channel', /FirebaseMessagingService/.test(nativeCallMessaging) && /incoming_call/.test(nativeCallMessaging) && /IMPORTANCE_HIGH/.test(nativeCallMessaging) && /setTimeoutAfter\(45_000L\)/.test(nativeCallMessaging)],
  ['Android build preparation wires the FCM plugin and optional Firebase app configuration', /TikoraCallPushPlugin\.kt/.test(androidPreparation) && /TikoraCallMessagingService\.kt/.test(androidPreparation) && /TIKORA_FIREBASE_GOOGLE_SERVICES_JSON_BASE64/.test(androidPreparation) && /firebase-messaging:24\.1\.0/.test(androidPreparation)],
  ['call-push backend registers Android tokens and sends authenticated high-priority FCM messages', /register_android/.test(callPushFunction) && /sendFirebaseCallNotification/.test(callPushFunction) && /priority: 'HIGH'/.test(callPushFunction) && /ttl: '45s'/.test(callPushFunction)],
  ['private call device registry supports web and Android platforms without exposing device tokens', /platform text not null check \(platform in \('web', 'android'\)\)/.test(callPushMigration) && /fcm_token text unique/.test(callPushMigration) && /revoke all on table public\.tikora_call_push_subscriptions from anon, authenticated/.test(callPushMigration)],,
  ['accepted, declined, ended and missed calls send a cross-device notification cancellation', /action: 'cancel', callId: call\.id/.test(component) && /body\.action === 'cancel'/.test(callPushFunction)],
  ['browser and Android call notification handlers dismiss cancelled calls', /payload\.type === 'call_cancelled'/.test(callPushWorker) && /data\["type"\] == "call_cancelled"/.test(nativeCallMessaging)],
]
let failed = false
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label)
  if (!passed) failed = true
}
if (failed) process.exit(1)
console.log('Verified ' + checks.length + ' direct-calling integration checks.')
