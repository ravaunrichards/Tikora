import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, stage, livekit, token, manager, legacyCapacityMigration, matchFlowMigration, referenceMap, broadcastFormats] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/TikoraLiveVideoStage.tsx', 'utf8'),
  readFile('src/lib/livekit.ts', 'utf8'),
  readFile('supabase/functions/livekit-token/index.ts', 'utf8'),
  readFile('supabase/functions/manage-live-participant/index.ts', 'utf8'),
  readFile('supabase/migrations/098_Independent_Cohost_Capacity.sql', 'utf8'),
  readFile('supabase/migrations/200_Live_Cohost_Four_Host_Match_Flow.sql', 'utf8'),
  readFile('docs/LIVE_PARTICIPATION_REFERENCE_MAP.md', 'utf8'),
  readFile('docs/LIVE_BROADCAST_FORMATS.md', 'utf8'),
])

// A Co-Host invitation only adds a publisher to the shared LIVE; it never starts a match.
assert.ok(app.includes("supabase.rpc('send_tikora_cohost_invitation'"), 'Co-Host invitations must use the server-side invitation RPC')
assert.ok(app.includes("supabase.rpc('respond_to_tikora_cohost_invitation'"), 'Accept/reject must use the server-side invitation response RPC')
assert.ok(app.includes("if (battle) {\n      notify('A match has started. New Co-Hosts can join again after the match ends.')"), 'New Co-Host invitations must be blocked after match start')
assert.ok(app.includes('const maxHosts = 4'), 'The UI must use a fixed four-host maximum independent of stage format')
assert.ok(app.includes('const hostRoster: Participant[]'), 'The primary host must be included in the four-host roster')
assert.ok(app.includes('const activeCohostHostCount = hostRoster.length'), 'The match format must derive from the visible host count')
assert.ok(app.includes('Array.from({ length: 4 }'), 'The host interface must expose four active/pending/open host positions')
assert.ok(app.includes('pendingCurrentRoomCohostInvites.length > 0'), 'A match cannot start while host invitations are unresolved')
assert.ok(app.includes("useState<'individual' | 'team'>('individual')"), 'Individual must be the default match format')
assert.ok(app.includes('A vs B vs C · every host competes individually'), 'Three active hosts must default to an individual match')
assert.ok(app.includes('A vs B vs C vs D · four-way scoring'), 'Four-host individual format must be available')
assert.ok(app.includes('Hosts A & B vs C & D'), 'Four-host Team 2v2 must be represented in match UI')
assert.ok(app.includes('battle-individual-scores'), 'Individual matches must display a per-host scoreboard')
assert.ok(app.includes('disabled={!activeRoom.isMine || !liveCoHostsEnabled || battle || activeCohostHostCount + pendingCurrentRoomCohostInvites.length >= 4'), 'Invites must be disabled when a match is active or all slots are used')
assert.ok(app.includes('async function removeCoHost(') && app.includes("functions.invoke('manage-live-participant'"), 'The owner must be able to remove a Co-Host through the authenticated server endpoint')

// The stage auto-selects Duo/Trio/Squad and uses separate two-versus-two columns for Team mode.
assert.ok(stage.includes("hostParticipants.length === 3 ? 'Trio' : 'Duo'"), 'Two and three-host layouts must adapt to the active host count')
assert.ok(stage.includes("hostParticipants.length >= 4 ? 'Squad'"), 'Four active hosts must use a four-tile layout by default')
assert.ok(stage.includes("battleActive && battleType === 'team' && hostParticipants.length === 4 ? 'Team 2v2'"), 'Team 2v2 stage must activate only for four hosts')
assert.ok(stage.includes('tikora-live-team-composition'), 'Team 2v2 must visually group two hosts per side')
assert.ok(stage.includes('participant.team === team'), 'Team 2v2 group membership must use each host team assignment')

// The database independently enforces invitation limits and locks the roster after match start.
assert.ok(matchFlowMigration.includes('v_current_hosts + v_pending_invites >= 4'), 'Server invitation capacity must count active and pending hosts against four')
assert.ok(matchFlowMigration.includes("status in ('active','scheduled')"), 'Server must block invitations/acceptance during an active or scheduled match')
assert.ok(matchFlowMigration.includes('v_host_count < 2 or v_host_count > 4'), 'Server must limit Individual matches to 2–4 active hosts')
assert.ok(matchFlowMigration.includes("p_battle_type = 'team' and v_host_count <> 4"), 'Server must require exactly four hosts for Team 2v2')
assert.ok(matchFlowMigration.includes('winner_user_id uuid'), 'The match ledger must store an individual creator winner')
assert.ok(matchFlowMigration.includes('individual_score'), 'Individual wins must be based on per-creator scores')
assert.ok(matchFlowMigration.includes('winner_user_id = bp.user_id'), 'The creator leaderboard must use individual match winners')
assert.ok(matchFlowMigration.includes('grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated'), 'The secure invitation response RPC must be available to signed-in creators')

// Each host is a distinct LiveKit publisher identity with its own remote media tiles.
assert.ok(livekit.includes('identity: authData.user.id') || token.includes('identity: authData.user.id'), 'LiveKit tokens must use the authenticated user identity')
assert.ok(stage.includes('findVideoTrack(room, participant.id, local, mode)'), 'Each host and guest video tile must resolve media by its own participant identity')
assert.ok(app.includes('room.on(RoomEvent.TrackSubscribed, onSubscribed)'), 'Remote video tiles must respond to individual subscribed tracks')
assert.ok(app.includes('room.on(RoomEvent.TrackSubscribed, addTrack)'), 'Remote audio tracks must be attached independently')
assert.ok(app.includes('liveKitRoom.localParticipant.setMicrophoneEnabled(!nextMuted)'), 'Each publisher must control its own microphone')
assert.ok(app.includes('liveKitRoom.localParticipant.setCameraEnabled(true'), 'Each publisher must control its own camera')

// Co-Host stage and Multi-Guest stage must remain distinct even when both are enabled.
assert.ok(stage.includes('const showHostStage = !multiGuestEnabled || coHostSessionActive'), 'Co-Host stage must stay visible when Multi-Guest is enabled')
assert.ok(stage.includes("const guests = participants.filter((participant) => participant.role === 'Guest'"), 'The Multi-Guest grid must contain only guest participants')
assert.ok(!stage.includes('...coHosts,'), 'Co-Hosts must never be mapped into guest-seat arrays')
assert.ok(legacyCapacityMigration.includes('drop trigger if exists enforce_tikora_cohost_unified_seat_capacity'), 'Co-Host membership must not invoke guest-seat capacity enforcement')
assert.ok(legacyCapacityMigration.includes('v_active + v_pending >= greatest(v_capacity - 1, 0)'), 'Multi-Guest seats must reserve their primary host position and count guest rows only')
assert.ok(!legacyCapacityMigration.includes('v_cohosts') && !legacyCapacityMigration.includes('v_pending_cohosts'), 'Guest capacity must not count active or pending Co-Hosts')
assert.ok(!legacyCapacityMigration.includes('v_current_hosts + v_pending_invites + v_active_guests + v_pending_guest_invites'), 'Sending a Co-Host invitation must not consume guest seats')

// The LiveKit SDK reconnection lifecycle is visible and roster state is refreshed after recovery.
for (const event of ['RoomEvent.Reconnecting','RoomEvent.Reconnected','RoomEvent.Disconnected','RoomEvent.ParticipantConnected','RoomEvent.ParticipantDisconnected']) {
  assert.ok(app.includes(event), 'Missing LiveKit connection lifecycle handler: ' + event)
}
assert.ok(app.includes('void refreshLiveParticipants(activeRoom.id)'), 'Roster must refresh after media reconnects')
assert.ok(app.includes('Connection interrupted · reconnecting your LIVE media'), 'The LIVE UI must expose reconnecting state')
assert.ok(app.includes('LIVE media disconnected'), 'The LIVE UI must expose disconnected state')
assert.ok(
  stage.includes('setIsParticipantConnected(participantConnected)')
    && stage.includes('findTikoraLiveRemoteParticipant(room, participant.id)')
    && stage.includes("participant.role === 'Guest' ? 'Guest reconnecting…' : 'Host reconnecting…'")
    && stage.includes('room.on(RoomEvent.ParticipantConnected, onTrackChanged)')
    && stage.includes('room.on(RoomEvent.ParticipantDisconnected, onTrackChanged)'),
  'Each active remote host tile must expose participant-level connection loss and recovery'
)

// Server token and removal paths enforce accepted host membership and revoke before disconnecting.
for (const snippet of [
  "from('live_participants')",
  "const isCohost = participant?.role === 'co_host'",
  'resolveGameWaveAccess({ isHost, isCohost, isAcceptedGuest: isGuest })',
  'gameWaveAccess.canPublishLiveMedia',
]) assert.ok(token.includes(snippet), 'LiveKit publisher token authorization missing: ' + snippet)
assert.ok(manager.includes("role === 'co_host'"), 'Participant manager must identify the Co-Host role')
assert.ok(manager.includes('Database membership is already revoked'), 'Removal must revoke database access before provider disconnect')

// Permanent TikTok reference inventory and the operational docs must describe the new separation.
for (const phrase of [
  'up to three additional hosts',
  'does not start a match',
  'four-host ceiling',
  'Individual or Team 2v2',
  'Multi-Guest',
  'distinct authenticated participant identity',
  'independent published media tracks',
]) {
  assert.ok(referenceMap.includes(phrase) || broadcastFormats.includes(phrase), 'Documentation must explain the host/match behavior: ' + phrase)
}

console.log('Independent Co-Host publishers, four-host pre-match capacity, roster locking, adaptive layouts, Individual/Team 2v2 scoring and Multi-Guest isolation checks passed.')
