import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [migration, controlRoom, controlCss, app, discovery, discoveryCss, cohostCheck, packageText, workflow] = await Promise.all([
  readFile('supabase/migrations/20261223030000_phase3_advanced_live_streaming_operations.sql', 'utf8'),
  readFile('src/LiveOperationsCenter.tsx', 'utf8'),
  readFile('src/live-operations-center.css', 'utf8'),
  readFile('src/App.tsx', 'utf8'),
  readFile('src/DiscoveryHub.tsx', 'utf8'),
  readFile('src/discovery-hub.css', 'utf8'),
  readFile('scripts/check-live-cohost-independent-streams.mjs', 'utf8'),
  readFile('package.json', 'utf8'),
  readFile('.github/workflows/ci.yml', 'utf8'),
])

const packageJson = JSON.parse(packageText)

for (const snippet of [
  'create table if not exists public.live_broadcast_schedules',
  'create table if not exists public.live_schedule_reminders',
  'create table if not exists public.live_room_moderators',
  'create or replace function public.can_view_tikora_live_room(p_room_id uuid)',
  'public.is_tikora_live_moderator(r.id,auth.uid())',
  'drop policy if exists "authenticated viewers send LIVE chat when enabled" on public.live_chat_messages',
  'create table if not exists public.live_chat_moderation_events',
  'create table if not exists public.live_room_analytics_snapshots',
  'create table if not exists public.live_broadcast_analytics_events',
  'alter publication supabase_realtime add table public.live_chat_moderation_events',
  'insert into public.live_chat_moderation_events(room_id,message_id,action,actor_id)',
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
  'create trigger tikora_live_chat_safety_before_insert',
  'alter publication supabase_realtime add table public.live_chat_moderation_events',
  'create trigger tikora_capture_live_concurrency_snapshot',
  'create trigger tikora_notify_live_schedule_started',
  'create trigger tikora_end_live_broadcast_schedule',
  "audience in ('public','followers')",
  "array['image/jpeg','image/png','image/webp']",
  'file_size_limit = 4194304',
  'from public.live_room_viewer_activity',
  'from public.live_room_viewer_engagement_windows',
  'from public.gift_events',
  'from public.live_chat_messages',
  'from public.live_broadcast_analytics_events',
  'grant execute on function public.schedule_tikora_live_broadcast',
  'grant execute on function public.add_tikora_live_moderator',
  'grant execute on function public.update_tikora_live_chat_controls',
  'grant execute on function public.moderate_tikora_live_chat_message',
  'grant execute on function public.get_tikora_live_analytics',
]) {
  assert.ok(migration.includes(snippet), 'LIVE operations migration missing: ' + snippet)
}

assert.ok(migration.includes('as $function$\ndeclare\n  v_schedule public.live_broadcast_schedules%rowtype;'), 'Scheduled LIVE linking must have a valid dollar-quoted function body')
assert.ok(migration.includes('do $moderation_publicationassert.ok(migration.includes('end;\n$function$;'), 'Scheduled LIVE linking must close its dollar-quoted function body')
assert.ok(!migration.includes('as $\ndeclare\n  v_schedule'), 'Scheduled LIVE linking must not use a truncated SQL delimiter')
assert.ok(migration.includes("v_schedule.audience in ('public','followers')"), 'Private scheduled broadcasts must not notify all followers when they go live')
assert.ok(migration.includes("and s.audience in ('public','followers')"), 'Private scheduled broadcasts must not trigger public follower reminders')
assert.ok(migration.includes("and status = 'live'") && migration.includes('Only the LIVE host can appoint moderators'), 'Moderator management must be limited to active room hosts')
assert.ok(migration.includes('public.is_tikora_live_moderator(new.room_id,new.user_id)'), 'Chat moderation must be enforced with the room-scoped moderator role')
const moderationFunction = migration.slice(migration.indexOf('create or replace function public.moderate_tikora_live_chat_message'), migration.indexOf('create or replace function public.enforce_tikora_live_chat_controls'))
assert.ok(moderationFunction.indexOf('from public.live_rooms') < moderationFunction.indexOf('from public.live_chat_messages\n  where id = p_message_id'), 'Room pin serialization must lock the room before locking the individual chat message')
assert.ok(migration.includes('make_interval(secs => v_slow_mode::integer)'), 'Slow mode must be enforced on the server, not only in the client')
assert.ok(migration.includes('followers_only_chat'), 'Followers-only chat must be enforced by the insert trigger')
assert.ok(migration.includes('chat_word_filter'), 'Filtered words must be enforced by the insert trigger')
assert.ok(migration.includes('p_action not in (\'remove\',\'pin\',\'unpin\')'), 'Chat moderation must have a narrow action allow-list')
assert.ok(migration.includes('public.is_tikora_live_pro(v_host_id)'), 'Analytics must report the broadcast host LIVE PRO entitlement')
assert.ok(migration.includes("from public.user_badges ub") && migration.includes("ub.badge_id = 'live_pro'"), 'LIVE PRO limits must use the canonical administrator-managed badge table')
assert.ok(!migration.includes('live_pro_accounts'), 'LIVE PRO checks must not depend on the retired legacy entitlement table')
assert.ok(migration.includes("cron.schedule(\n      'tikora-live-schedule-reminders'"), 'Upcoming LIVE reminders must be scheduled through one named cron job')
assert.ok(!/LIVEKIT_API_(?:KEY|SECRET)|SERVICE_ROLE_KEY/i.test(migration), 'The LIVE operations migration must not embed provider credentials')
assert.ok(migration.startsWith('-- Phase 3: Advanced LIVE broadcasting operations.'), 'The migration must be clearly marked as additive Phase 3 work')

for (const snippet of [
  "type Tab = 'Overview' | 'Schedule' | 'Moderation' | 'Analytics' | 'Battle history' | 'LIVE PRO'",
  'isHost: boolean',
  'canModerate: boolean',
  'disabled={!isHost}',
  'disabled={saving || !isHost}',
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
  "rpc('get_tikora_live_analytics'",
  'Peak concurrent viewers is based on recorded 90-second heartbeat windows',
]) {
  assert.ok(controlRoom.includes(snippet), 'LIVE Control Room missing: ' + snippet)
}

for (const snippet of [
  "import LiveOperationsCenter from './LiveOperationsCenter'",
  'const [liveOperationsOpen, setLiveOperationsOpen] = useState(false)',
  'const [pendingLiveScheduleId, setPendingLiveScheduleId] = useState<string | null>(null)',
  'const [activeRoomCanModerate, setActiveRoomCanModerate] = useState(false)',
  'isHost={Boolean(activeRoom?.isMine)}',
  'canModerate={Boolean(activeRoom?.isMine || activeRoomCanModerate)}',
  "rpc('link_tikora_live_broadcast_schedule'",
  'setLiveOperationsOpen(true)',
  'roomId={activeRoom?.isMine ? activeRoom.id ?? null : null}',
  'linkedLiveRoomId = params.get(\'live\')?.trim()',
  'if (linkedLiveRoomId && !session)',
  'void openPopularLiveRoom(linkedLiveRoomId)',
  "table: 'live_chat_moderation_events'",
  "event.action === 'remove'",
  'live-chat-pinned-badge',
  "table: 'live_chat_moderation_events'",
  "event.action === 'remove'",
  'live-chat-pinned-badge',
  'live-description',
  'live-category',
]) {
  assert.ok(app.includes(snippet), 'LIVE Control Room app integration missing: ' + snippet)
}

const directLinkStart = app.indexOf('async function openPopularLiveRoom')
const directLinkEnd = app.indexOf('\n  async function ', directLinkStart + 10)
const directLinkHandler = app.slice(directLinkStart, directLinkEnd > directLinkStart ? directLinkEnd : directLinkStart + 3000)
assert.ok(directLinkHandler.includes(".eq('status', 'live')") && !directLinkHandler.includes(".eq('audience', 'public')"), 'Shared LIVE links must rely on room audience RLS so follower/invited access is retained')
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

for (const snippet of [
  '.live-operations-modal',
  '.live-operations-tabs',
  '.live-analytics-grid',
  '.live-pro-feature-list',
  '@media (max-width: 700px)',
]) {
  assert.ok(controlCss.includes(snippet), 'LIVE Control Room responsive styling missing: ' + snippet)
}
for (const snippet of [
  '.discovery-upcoming-live',
  '.discovery-upcoming-live-card',
  '.discovery-reminder-button',
  '@media(max-width:640px)',
]) {
  assert.ok(discoveryCss.includes(snippet), 'Scheduled LIVE discovery styling missing: ' + snippet)
}

assert.ok(cohostCheck.includes('Each host is a distinct LiveKit publisher identity'), 'Independent multi-host regression test must remain in the repository')
assert.ok(cohostCheck.includes('Co-Hosts must never be mapped into guest-seat arrays'), 'The guest-seat isolation regression test must remain in the repository')
assert.ok(cohostCheck.includes('Host A, B, C and D'), 'Four-host composition regression test must remain in the repository')
assert.equal(packageJson.scripts['check:live-operations'], 'node scripts/check-live-operations-control-room.mjs')
assert.ok(workflow.includes('npm run check:live-operations'), 'CI must run the LIVE operations control room regression test')

console.log('Phase 3 LIVE operations: schedule, privacy, reminders, moderation, analytics, LIVE PRO and independent-host guard checks passed.')
) && migration.includes('$moderation_publication$;'), 'Realtime publication setup must use a valid SQL DO-block delimiter')
assert.ok(migration.includes('end;\n$function$;'), 'Scheduled LIVE linking must close its dollar-quoted function body')
assert.ok(!migration.includes('as $\ndeclare\n  v_schedule'), 'Scheduled LIVE linking must not use a truncated SQL delimiter')
assert.ok(migration.includes("v_schedule.audience in ('public','followers')"), 'Private scheduled broadcasts must not notify all followers when they go live')
assert.ok(migration.includes("and s.audience in ('public','followers')"), 'Private scheduled broadcasts must not trigger public follower reminders')
assert.ok(migration.includes("and status = 'live'") && migration.includes('Only the LIVE host can appoint moderators'), 'Moderator management must be limited to active room hosts')
assert.ok(migration.includes('public.is_tikora_live_moderator(new.room_id,new.user_id)'), 'Chat moderation must be enforced with the room-scoped moderator role')
const moderationFunction = migration.slice(migration.indexOf('create or replace function public.moderate_tikora_live_chat_message'), migration.indexOf('create or replace function public.enforce_tikora_live_chat_controls'))
assert.ok(moderationFunction.indexOf('from public.live_rooms') < moderationFunction.indexOf('from public.live_chat_messages\n  where id = p_message_id'), 'Room pin serialization must lock the room before locking the individual chat message')
assert.ok(migration.includes('make_interval(secs => v_slow_mode::integer)'), 'Slow mode must be enforced on the server, not only in the client')
assert.ok(migration.includes('followers_only_chat'), 'Followers-only chat must be enforced by the insert trigger')
assert.ok(migration.includes('chat_word_filter'), 'Filtered words must be enforced by the insert trigger')
assert.ok(migration.includes('p_action not in (\'remove\',\'pin\',\'unpin\')'), 'Chat moderation must have a narrow action allow-list')
assert.ok(migration.includes('public.is_tikora_live_pro(v_host_id)'), 'Analytics must report the broadcast host LIVE PRO entitlement')
assert.ok(migration.includes("from public.user_badges ub") && migration.includes("ub.badge_id = 'live_pro'"), 'LIVE PRO limits must use the canonical administrator-managed badge table')
assert.ok(!migration.includes('live_pro_accounts'), 'LIVE PRO checks must not depend on the retired legacy entitlement table')
assert.ok(migration.includes("cron.schedule(\n      'tikora-live-schedule-reminders'"), 'Upcoming LIVE reminders must be scheduled through one named cron job')
assert.ok(!/LIVEKIT_API_(?:KEY|SECRET)|SERVICE_ROLE_KEY/i.test(migration), 'The LIVE operations migration must not embed provider credentials')
assert.ok(migration.startsWith('-- Phase 3: Advanced LIVE broadcasting operations.'), 'The migration must be clearly marked as additive Phase 3 work')

for (const snippet of [
  "type Tab = 'Overview' | 'Schedule' | 'Moderation' | 'Analytics' | 'Battle history' | 'LIVE PRO'",
  'isHost: boolean',
  'canModerate: boolean',
  'disabled={!isHost}',
  'disabled={saving || !isHost}',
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
  "rpc('get_tikora_live_analytics'",
  'Peak concurrent viewers is based on recorded 90-second heartbeat windows',
]) {
  assert.ok(controlRoom.includes(snippet), 'LIVE Control Room missing: ' + snippet)
}

for (const snippet of [
  "import LiveOperationsCenter from './LiveOperationsCenter'",
  'const [liveOperationsOpen, setLiveOperationsOpen] = useState(false)',
  'const [pendingLiveScheduleId, setPendingLiveScheduleId] = useState<string | null>(null)',
  'const [activeRoomCanModerate, setActiveRoomCanModerate] = useState(false)',
  'isHost={Boolean(activeRoom?.isMine)}',
  'canModerate={Boolean(activeRoom?.isMine || activeRoomCanModerate)}',
  "rpc('link_tikora_live_broadcast_schedule'",
  'setLiveOperationsOpen(true)',
  'roomId={activeRoom?.isMine ? activeRoom.id ?? null : null}',
  'linkedLiveRoomId = params.get(\'live\')?.trim()',
  'if (linkedLiveRoomId && !session)',
  'void openPopularLiveRoom(linkedLiveRoomId)',
  "table: 'live_chat_moderation_events'",
  "event.action === 'remove'",
  'live-chat-pinned-badge',
  "table: 'live_chat_moderation_events'",
  "event.action === 'remove'",
  'live-chat-pinned-badge',
  'live-description',
  'live-category',
]) {
  assert.ok(app.includes(snippet), 'LIVE Control Room app integration missing: ' + snippet)
}

const directLinkStart = app.indexOf('async function openPopularLiveRoom')
const directLinkEnd = app.indexOf('\n  async function ', directLinkStart + 10)
const directLinkHandler = app.slice(directLinkStart, directLinkEnd > directLinkStart ? directLinkEnd : directLinkStart + 3000)
assert.ok(directLinkHandler.includes(".eq('status', 'live')") && !directLinkHandler.includes(".eq('audience', 'public')"), 'Shared LIVE links must rely on room audience RLS so follower/invited access is retained')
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

for (const snippet of [
  '.live-operations-modal',
  '.live-operations-tabs',
  '.live-analytics-grid',
  '.live-pro-feature-list',
  '@media (max-width: 700px)',
]) {
  assert.ok(controlCss.includes(snippet), 'LIVE Control Room responsive styling missing: ' + snippet)
}
for (const snippet of [
  '.discovery-upcoming-live',
  '.discovery-upcoming-live-card',
  '.discovery-reminder-button',
  '@media(max-width:640px)',
]) {
  assert.ok(discoveryCss.includes(snippet), 'Scheduled LIVE discovery styling missing: ' + snippet)
}

assert.ok(cohostCheck.includes('Each host is a distinct LiveKit publisher identity'), 'Independent multi-host regression test must remain in the repository')
assert.ok(cohostCheck.includes('Co-Hosts must never be mapped into guest-seat arrays'), 'The guest-seat isolation regression test must remain in the repository')
assert.ok(cohostCheck.includes('Host A, B, C and D'), 'Four-host composition regression test must remain in the repository')
assert.equal(packageJson.scripts['check:live-operations'], 'node scripts/check-live-operations-control-room.mjs')
assert.ok(workflow.includes('npm run check:live-operations'), 'CI must run the LIVE operations control room regression test')

console.log('Phase 3 LIVE operations: schedule, privacy, reminders, moderation, analytics, LIVE PRO and independent-host guard checks passed.')
