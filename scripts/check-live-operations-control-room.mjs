import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const files = await Promise.all([
  readFile('supabase/migrations/164_Advanced_Live_Streaming_Operations.sql', 'utf8'),
  readFile('src/LiveOperationsCenter.tsx', 'utf8'),
  readFile('src/live-operations-center.css', 'utf8'),
  readFile('src/App.tsx', 'utf8'),
  readFile('src/DiscoveryHub.tsx', 'utf8'),
  readFile('src/discovery-hub.css', 'utf8'),
  readFile('scripts/check-live-cohost-independent-streams.mjs', 'utf8'),
  readFile('package.json', 'utf8'),
  readFile('.github/workflows/ci.yml', 'utf8'),
])
const [migration, controlRoom, controlCss, app, discovery, discoveryCss, cohostCheck, packageText, workflow] = files
const packageJson = JSON.parse(packageText)

const migrationSnippets = [
  'create table if not exists public.live_broadcast_schedules',
  'create table if not exists public.live_schedule_reminders',
  'create table if not exists public.live_room_moderators',
  'create table if not exists public.live_chat_moderation_events',
  'create table if not exists public.live_room_analytics_snapshots',
  'create table if not exists public.live_broadcast_analytics_events',
  'create or replace function public.schedule_tikora_live_broadcast',
  'create or replace function public.cancel_tikora_live_broadcast_schedule',
  'create or replace function public.set_tikora_live_schedule_reminder',
  'create or replace function public.get_tikora_live_scheduled_broadcasts',
  'create or replace function public.link_tikora_live_broadcast_schedule',
  'create or replace function public.update_tikora_live_broadcast_metadata',
  'create or replace function public.add_tikora_live_moderator',
  'create or replace function public.remove_tikora_live_moderator',
  'create or replace function public.update_tikora_live_chat_controls',
  'create or replace function public.moderate_tikora_live_chat_message',
  'create or replace function public.enforce_tikora_live_chat_controls',
  'create or replace function public.get_tikora_live_analytics',
  'create or replace function public.dispatch_tikora_live_schedule_reminders',
  'create or replace function public.can_view_tikora_live_room(p_room_id uuid)',
  'create trigger tikora_live_chat_safety_before_insert',
  'create trigger tikora_capture_live_concurrency_snapshot',
  'create trigger tikora_capture_live_concurrency_snapshot_update',
  'create trigger tikora_notify_live_schedule_started',
  'create trigger tikora_end_live_broadcast_schedule',
  'alter publication supabase_realtime add table public.live_chat_moderation_events',
  'drop policy if exists "authenticated viewers send LIVE chat when enabled" on public.live_chat_messages',
  "public.is_tikora_live_moderator(r.id,auth.uid())",
  "audience in ('public','followers')",
  "array['image/jpeg','image/png','image/webp']",
  'file_size_limit = 4194304',
  'from public.live_room_viewer_activity',
  'from public.live_room_viewer_engagement_windows',
  'from public.gift_events',
  'from public.live_chat_messages',
  'from public.live_broadcast_analytics_events',
  "from public.user_badges ub",
  "ub.badge_id = 'live_pro'",
  'grant execute on function public.schedule_tikora_live_broadcast',
  'grant execute on function public.add_tikora_live_moderator',
  'grant execute on function public.update_tikora_live_chat_controls',
  'grant execute on function public.moderate_tikora_live_chat_message',
  'grant execute on function public.get_tikora_live_analytics',
]

for (const snippet of migrationSnippets) {
  assert.ok(migration.includes(snippet), 'LIVE operations migration missing: ' + snippet)
}

assert.ok(migration.includes('as $function$\ndeclare\n  v_schedule public.live_broadcast_schedules%rowtype;'), 'Scheduled LIVE link function must have a valid SQL delimiter')
assert.ok(migration.includes('end;\n$function$;'), 'Scheduled LIVE link function must close its SQL delimiter')
assert.ok(migration.includes('do $moderation_publication$') && migration.includes('$moderation_publication$;'), 'Realtime publication setup must have a valid DO-block delimiter')
assert.ok(!migration.includes('do $\nbegin'), 'Migration must not contain a truncated DO-block delimiter')
assert.ok(!/^as \$(?:\\s|$)/m.test(migration), 'Migration must not contain truncated function-body delimiters')
assert.ok(migration.includes('v_active_count >= (case when v_is_pro then 20 else 5 end) then'), 'LIVE PRO schedule quota CASE expression must be parenthesized for PostgreSQL')
assert.ok(!migration.includes('after insert or update of last_heartbeat_at'), 'PostgreSQL heartbeat triggers must separate INSERT and UPDATE OF events')
assert.ok(migration.includes("v_schedule.audience in ('public','followers')"), 'Private scheduled LIVE must not notify all followers when going live')
assert.ok(migration.includes("and s.audience in ('public','followers')"), 'Private schedules must not fan out broad follower reminders')
assert.ok(migration.includes('make_interval(secs => v_slow_mode::integer)'), 'Slow mode must be enforced by the database')
assert.ok(migration.includes('p_action not in (\'remove\',\'pin\',\'unpin\')'), 'Moderation actions must use a strict allow-list')
assert.ok(migration.includes('p_action is null or p_action not in'), 'Null moderation actions must not fall through to the remove action')
assert.ok(migration.includes('public.is_tikora_live_pro(v_host_id)'), 'Analytics must report the broadcast host entitlement')
assert.ok(!migration.includes('live_pro_accounts'), 'LIVE PRO must not use the retired legacy entitlement table')
assert.ok(!/LIVEKIT_API_(?:KEY|SECRET)|SERVICE_ROLE_KEY/i.test(migration), 'Migration must not embed provider secrets')

const moderationFunction = migration.slice(
  migration.indexOf('create or replace function public.moderate_tikora_live_chat_message'),
  migration.indexOf('create or replace function public.enforce_tikora_live_chat_controls'),
)
assert.ok(
  moderationFunction.indexOf('from public.live_rooms') < moderationFunction.indexOf('from public.live_chat_messages\n  where id = p_message_id'),
  'Room-level pin operations must lock the room before the message row',
)

const componentSnippets = [
  "type Tab = 'Overview' | 'Schedule' | 'Moderation' | 'Analytics' | 'Battle history' | 'LIVE PRO'",
  'isHost: boolean',
  'canModerate: boolean',
  "rpc('schedule_tikora_live_broadcast'",
  "rpc('cancel_tikora_live_broadcast_schedule'",
  "rpc('update_tikora_live_broadcast_metadata'",
  "rpc('add_tikora_live_moderator'",
  "rpc('remove_tikora_live_moderator'",
  "rpc('update_tikora_live_chat_controls'",
  "rpc('moderate_tikora_live_chat_message'",
  "rpc('get_tikora_live_analytics'",
  "rpc('record_tikora_live_broadcast_share'",
  "from('live_battle_results')",
  "storage.from('tikora-live-covers')",
  "isLivePro ? '20' : '5'",
  'No self-service subscription checkout',
  'Peak concurrent viewers is based on recorded 90-second heartbeat windows',
  'disabled={saving || !isHost}',
]
for (const snippet of componentSnippets) {
  assert.ok(controlRoom.includes(snippet), 'LIVE Control Room missing: ' + snippet)
}

const appSnippets = [
  "import LiveOperationsCenter from './LiveOperationsCenter'",
  'const [liveOperationsOpen, setLiveOperationsOpen] = useState(false)',
  'const [pendingLiveScheduleId, setPendingLiveScheduleId] = useState<string | null>(null)',
  'const [activeRoomCanModerate, setActiveRoomCanModerate] = useState(false)',
  "rpc('link_tikora_live_broadcast_schedule'",
  'isHost={Boolean(activeRoom?.isMine)}',
  'canModerate={Boolean(activeRoom?.isMine || activeRoomCanModerate)}',
  'setLiveOperationsOpen(true)',
  "linkedLiveRoomId = params.get('live')?.trim()",
  'if (linkedLiveRoomId && !session)',
  'void openPopularLiveRoom(linkedLiveRoomId)',
  "table: 'live_chat_moderation_events'",
  "event.action === 'remove'",
  'setPendingLiveScheduleId(null)',
  "is('deleted_at', null)",
  'live-chat-pinned-badge',
]
for (const snippet of appSnippets) {
  assert.ok(app.includes(snippet), 'LIVE App integration missing: ' + snippet)
}

for (const snippet of [
  'type ScheduledLiveRow',
  "rpc('get_tikora_live_scheduled_broadcasts'",
  "rpc('set_tikora_live_schedule_reminder'",
  'Upcoming LIVE broadcasts',
  'Reminder set',
  "storage.from('tikora-live-covers').getPublicUrl",
]) {
  assert.ok(discovery.includes(snippet), 'Scheduled LIVE discovery missing: ' + snippet)
}

const directLinkStart = app.indexOf('async function openPopularLiveRoom')
const directLinkEnd = app.indexOf('\n  async function ', directLinkStart + 10)
const directLinkHandler = app.slice(directLinkStart, directLinkEnd > directLinkStart ? directLinkEnd : directLinkStart + 3000)
assert.ok(directLinkHandler.includes(".eq('status', 'live')") && !directLinkHandler.includes(".eq('audience', 'public')"), 'Shared LIVE links must rely on room audience RLS')

for (const snippet of [
  '.live-operations-modal',
  '.live-operations-tabs',
  '.live-analytics-grid',
  '.live-pro-feature-list',
  '@media (max-width: 700px)',
]) {
  assert.ok(controlCss.includes(snippet), 'LIVE Control Room responsive style missing: ' + snippet)
}
for (const snippet of [
  '.discovery-upcoming-live',
  '.discovery-upcoming-live-card',
  '.discovery-reminder-button',
  '@media(max-width:640px)',
]) {
  assert.ok(discoveryCss.includes(snippet), 'Scheduled LIVE discovery style missing: ' + snippet)
}

assert.ok(cohostCheck.includes('Each host is a distinct LiveKit publisher identity'), 'Independent publishers must remain separate')
assert.ok(cohostCheck.includes('Co-Hosts must never be mapped into guest-seat arrays'), 'Co-Hosts must never be represented as guest seats')
assert.ok(cohostCheck.includes('four-host ceiling') && cohostCheck.includes('A vs B vs C vs D'), 'Four-host composition regression must remain')
assert.equal(packageJson.scripts['check:live-operations'], 'node scripts/check-live-operations-control-room.mjs')
assert.ok(workflow.includes('npm run check:live-operations'), 'CI must run the LIVE operations regression check')

console.log('Phase 3 LIVE operations regression checks passed: schedules/privacy/reminders/moderation/Realtime/analytics/LIVE PRO/independent publishers.')
