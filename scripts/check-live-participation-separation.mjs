import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [app, cohostMigration, guestMigration, hardeningMigration, token, manager, docs, invitationRealtimeMigration, phase7Migration] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('supabase/migrations/20261216050817_007_Live_Chat_And_Cohost_Formats.sql', 'utf8'),
  readFile('supabase/migrations/20261216050823_010_Live_Multi_Guest.sql', 'utf8'),
  readFile('supabase/migrations/20261216051003_019_Live_Participation_Hardening.sql', 'utf8'),
  readFile('supabase/functions/livekit-token/index.ts', 'utf8'),
  readFile('supabase/functions/manage-live-participant/index.ts', 'utf8'),
  readFile('docs/LIVE_PARTICIPATION_REFERENCE_MAP.md', 'utf8'),
  readFile('supabase/migrations/20261219093003_068_Cohost_Invitation_Realtime_Publication.sql', 'utf8'),
  readFile('supabase/migrations/20261220235900_098_Independent_Cohost_Capacity.sql', 'utf8'),
])

assert.ok(
  invitationRealtimeMigration.includes("tablename = 'live_invitations'") &&
  invitationRealtimeMigration.includes('alter publication supabase_realtime add table public.live_invitations'),
  'Co-Host invitation changes must be included in Supabase Realtime publication',
)

// The UI must retain two separately named entry points, settings and invitation RPCs.
for (const snippet of [
  "supabase.rpc('send_tikora_cohost_invitation'",
  "supabase.rpc('send_tikora_guest_invitation'",
  'liveCoHostsEnabled',
  'multiGuestEnabled',
  'cohostInvites',
  'guestInvites',
  'tikora-cohost-inbox-',
  'live_invitations',
  'tikora-live-cohost-roster-',
  'tikora-live-guest-roster-',
  'refreshLiveParticipants(roomId)',
  'set_tikora_multi_guest_settings',
  'chooseMultiGuestLayout',
]) {
  assert.ok(app.includes(snippet), 'Missing independent Co-host / Multi-Guest UI wiring: ' + snippet)
}

// Co-host is a creator composition with its own roster, invitation and team assignment.
for (const snippet of [
  'cohost_format',
  'send_tikora_cohost_invitation',
  'respond_to_tikora_cohost_invitation',
  'live_participants',
  "'co_host'",
  "'Team 2v2'",
]) {
  assert.ok(cohostMigration.includes(snippet) || hardeningMigration.includes(snippet),
    'Missing Co-host-only database flow: ' + snippet)
}

// Multi-Guest has independent tables, invitation RPCs, capacity and layout settings.
for (const snippet of [
  'live_guest_invitations',
  'live_guest_participants',
  'send_tikora_guest_invitation',
  'respond_to_tikora_guest_invitation',
  'multi_guest_enabled',
  'multi_guest_limit',
]) {
  assert.ok(guestMigration.includes(snippet), 'Missing Multi-Guest-only database flow: ' + snippet)
}
assert.ok(hardeningMigration.includes('set_tikora_multi_guest_settings'))
assert.ok(phase7Migration.includes('send_tikora_cohost_invitation'))
assert.ok(phase7Migration.includes('respond_to_tikora_cohost_invitation') === false, 'Phase 7 must preserve the existing invitation acceptance contract')
assert.ok(phase7Migration.includes('drop trigger if exists enforce_tikora_cohost_unified_seat_capacity'))
assert.ok(!phase7Migration.includes('v_pending_cohosts') && !phase7Migration.includes('v_cohosts'), 'Co-Host capacity must not be coupled to Multi-Guest seats')
assert.ok(/Multi-Guest participants are never accepted\s*-- into the Co-Host table/.test(hardeningMigration), 'Migration hardening must prohibit cross-role acceptance')

// A user can publish only after membership is verified in the correct role table.
for (const snippet of [
  "from('live_participants')",
  "from('live_guest_participants')",
  "const isCohost = participant?.role === 'co_host'",
  'const isGuest = Boolean(guestParticipant)',
  'canPublish: body.canPublish === true && publishAuthorized',
]) {
  assert.ok(token.includes(snippet), 'LiveKit publishing authorization is missing role separation: ' + snippet)
}

// Removal checks and revokes each role independently before disconnecting media.
for (const snippet of [
  "from('live_participants')",
  "from('live_guest_participants')",
  "const isCohost = cohost?.role === 'co_host'",
  'const isGuest = Boolean(guest)',
  "role: isGuest ? 'guest' : 'co_host'",
  "from('live_battle_participants')",
  ".eq('status', 'active')",
  ".in('battle_id', activeBattles.map((battle) => battle.id))",
  "error: 'Could not clear battle membership; participant access was not changed'",
]) {
  assert.ok(manager.includes(snippet), 'Participant management is missing independent role handling: ' + snippet)
}

for (const snippet of [
  'Duo (Host A vs Host B)',
  'Trio (Host A, B and C)',
  'Squad (Host A, B, C and D)',
  'Team 2v2',
  'Multi-Guest has its own invitation, roster, capacity',
  'Guests do not count toward Co-host capacity',
]) {
  assert.ok(docs.includes(snippet), 'Reference map does not document feature separation: ' + snippet)
}

// Reject placeholder/malformed LiveKit URLs before ending rooms or revoking memberships.
assert.ok(manager.includes('isPlaceholderCredential(livekitUrl)'), 'Participant management must reject placeholder LiveKit URLs')
assert.ok(manager.includes('livekitHttpEndpoint = liveKitHttpUrl(livekitUrl)'), 'LiveKit URL must be validated before destructive participant actions')
assert.ok(manager.includes('new RoomServiceClient(livekitHttpEndpoint, livekitApiKey, livekitApiSecret)'), 'Participant actions must use the prevalidated LiveKit endpoint')

console.log('Co-host and Multi-Guest remain separate across UI flows, independent host capacity, LiveKit publishing authorization, participant removal and reference documentation.')
