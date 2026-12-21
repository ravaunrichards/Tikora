import { readFile } from 'node:fs/promises'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const migrationFiles = readdirSync('supabase/migrations')
const readMigration = (suffix) => {
  const matches = migrationFiles.filter((name) => name.endsWith('_' + suffix))
  assert.equal(matches.length, 1, `Expected exactly one migration ending in _${suffix}; found ${matches.length}`)
  return readFile('supabase/migrations/' + matches[0], 'utf8')
}

const [app, data, styles, migration, packageJson, workflow, docs, layoutSettingsMigration, referenceCapacityMigration, correctionMigration, unifiedStageMigration, phase7Migration] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/data.ts', 'utf8'),
  readFile('src/styles.css', 'utf8'),
  readMigration('019_live_participation_hardening.sql'),
  readFile('package.json', 'utf8').then(JSON.parse),
  readFile('.github/workflows/ci.yml', 'utf8'),
  readFile('docs/FEATURE_COMPLETENESS.md', 'utf8'),
  readMigration('20261219040000_independent_multi_guest_layout_seat_settings.sql'),
  readMigration('multi_guest_reference_layout_capacities.sql'),
  readMigration('correct_roundtable_one_guest_seat_capacity.sql'),
  readMigration('unify_guest_stage_host_seats.sql'),
  readMigration('phase7_independent_cohost_capacity.sql'),
])

const layouts = [
  'Side by Side',
  'Fixed Grid',
  'Fluid Grid',
  'Fixed Panel',
  'Fluid Panel',
  'Full Screen',
  'Roundtable 1',
  'Roundtable 2',
  'Spotlight',
]

const referenceCapacities = new Map([
  ['Side by Side', 10], ['Fixed Grid', 9], ['Fluid Grid', 3],
  ['Fixed Panel', 4], ['Fluid Panel', 3], ['Full Screen', 1],
  ['Roundtable 1', 8], ['Roundtable 2', 9], ['Spotlight', 9],
])

for (const layout of layouts) {
  assert.ok(data.includes("name: '" + layout + "'"), 'Missing Multi-Guest layout definition: ' + layout)
  const layoutDefinition = data.split('\n').find((line) => line.includes("name: '" + layout + "'"))
  assert.ok(layoutDefinition?.includes('slots: ' + referenceCapacities.get(layout)), 'Wrong reference maximum for ' + layout)
  assert.ok(data.includes('referenceImage:'), 'Original JPG references must remain available')
  const className = 'multi-guest-layout-' + layout.toLowerCase().replaceAll(' ', '-')
  assert.ok(styles.includes('.' + className), 'Missing responsive stage styling: ' + className)
}
const guestLayoutData = data.slice(data.indexOf('export const multiGuestLayouts'), data.indexOf('export const leagueTiers'))

for (const [layout, slug] of [
  ['Side by Side', 'side-by-side'],
  ['Fixed Grid', 'fixed-grid'],
  ['Fluid Grid', 'fluid-grid'],
  ['Fixed Panel', 'fixed-panel'],
  ['Fluid Panel', 'fluid-panel'],
  ['Full Screen', 'full-screen'],
  ['Roundtable 1', 'roundtable-1'],
  ['Roundtable 2', 'roundtable-2'],
  ['Spotlight', 'spotlight'],
]) {
  const thumbnail = '/assets/library/layouts/' + slug + '.png'
  const encodedLayout = layout.replaceAll(' ', '%20')
  const permanentReference = 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/' + encodedLayout + '.jpg'
  assert.ok(guestLayoutData.includes("image: '" + thumbnail + "'"), 'Layout must use its bundled production thumbnail: ' + layout)
  assert.ok(guestLayoutData.includes("referenceImage: '" + permanentReference + "'"), 'Layout must retain its permanent source reference: ' + layout)
  assert.ok(!guestLayoutData.includes('Temporary-Reference/main/'), 'Guest layout data must not depend on a temporary repository')
  const asset = await readFile('public/assets/library/layouts/' + slug + '.png')
  assert.ok(asset.length > 0, 'Missing bundled guest layout thumbnail: ' + layout)
}

for (const snippet of [
  'Multi-Guest stage layout',
  'chooseMultiGuestLayout(option.name)',
  'set_tikora_multi_guest_layout_settings',
  'guestSeatCapacityForLayout(layout, guestLayoutSettings, multiGuestLimit)',
  'circularAudioSeats',
  "supabase.rpc('set_tikora_multi_guest_layout'",
  ".eq('host_id', session.user.id)",
  "setLayout(layoutFromDatabase(roomRecord.multi_guest_layout))",
  'LiveKitParticipantVideo room={liveKitRoom} identity={participant.id}',
  'SEPARATE GUEST PARTICIPATION',
  'Total seat capacity (host included)',
  'saveMultiGuestSettings(!multiGuestEnabled)',
  "p_room_id: activeRoom.id",
  'p_enabled: enabled',
  'p_limit: limit',
  'live_guest_invitations',
  'live_guest_participants',
  'removeMultiGuest',
  'Guest invitations expire after 10 minutes',
]) {
  assert.ok(app.includes(snippet), 'Missing guest stage/settings/invitation wiring: ' + snippet)
}

for (const snippet of [
  'set_tikora_multi_guest_settings',
  'p_limit < 1 or p_limit > 8',
  'Only the LIVE host can change Multi-Guest settings',
  'Capacity cannot be lower than the current guest roster plus pending invitations',
  'for update',
  'grant execute on function public.set_tikora_multi_guest_settings(uuid,boolean,integer) to authenticated',
]) {
  assert.ok(migration.includes(snippet), 'Missing server-side guest settings protection: ' + snippet)
}

assert.equal(packageJson.scripts['check:guest-layouts'], 'node scripts/check-guest-layouts.mjs')
assert.ok(workflow.includes('npm run check:guest-layouts'), 'CI must execute guest layout/settings regression checks')
assert.ok(docs.includes('| Guest Layouts |'), 'Feature completeness must document the nine layouts')
for (const snippet of [
  'multi_guest_layout_settings',
  'set_tikora_multi_guest_layout_settings',
  'set_tikora_multi_guest_layout',
  'enforce_tikora_multi_guest_seat_settings',
  'Guest seats are locked for the selected layout',
  'selected Multi-Guest layout has reached its guest-seat capacity',
]) assert.ok(layoutSettingsMigration.includes(snippet), 'Missing per-layout server enforcement: ' + snippet)
for (const [layout, maximum] of referenceCapacities) {
  assert.ok(referenceCapacityMigration.includes("when '" + layout + "' then " + (layout === 'Roundtable 1' ? 9 : maximum)), 'Historical capacity migration must remain immutable: ' + layout)
}
assert.ok(referenceCapacityMigration.includes('p_limit > 10'), 'Room-wide guest capacity must permit ten guests')
assert.ok(referenceCapacityMigration.includes('multi_guest_limit between 1 and 10'), 'Room-wide database constraint must permit ten guests')
assert.ok(referenceCapacityMigration.includes('least(v_global_limit,v_max,coalesce'), 'Saved layout settings must never exceed the current layout maximum')
assert.equal((correctionMigration.match(/when 'Roundtable 1' then 9/g) || []).length, 5, 'Existing databases must receive the nine-seat Roundtable 1 correction across all five capacity branches')
assert.ok(app.includes('guestSeatCapacityForLayout'), 'The same layout/global-capacity calculation must power seat counts, previews and invitations')
assert.ok(app.includes('Up to {option.slots} total seats, including the host'), 'Layout chooser must show host-inclusive reference maxima')
assert.ok(app.includes('Total seat capacity (host included)'), 'Global capacity control must clarify that the host occupies a seat')
assert.ok(app.includes('Array.from({ length: 10 }'), 'Global capacity selector must support one through ten total seats')
assert.ok(app.includes("(!multiGuestEnabled || participants.some((participant) => participant.role === 'Co-host') || activeRoom.participationRole === 'co_host')"), 'The independent Co-Host stage must remain visible when Multi-Guest is enabled')
assert.ok(app.includes('const guests = participants.filter((participant) => participant.role === \'Guest\' && participant.initials !== \'+\')'), 'Multi-Guest stage must select only guest participants')
assert.ok(app.includes('coHostSessionActive ? Math.max(0, totalSeatCapacity - 1) : totalSeatCapacity'), 'The host seat is reserved only when the host is shown in the Multi-Guest stage')
assert.ok(!app.includes('...coHosts,'), 'Co-Hosts must never be inserted into the Multi-Guest seat array')
assert.ok(phase7Migration.includes('drop trigger if exists enforce_tikora_cohost_unified_seat_capacity'), 'Co-Host membership must not consume guest seats')
assert.ok(styles.includes('.multi-guest-layout-side-by-side .multi-guest-stage-grid > .stage-tile:nth-child(-n+2)'), 'Side by Side must reserve two wide top seats')
assert.ok(unifiedStageMigration.includes("when ''Roundtable 1'' then 8"), 'Forward migration must correct Roundtable 1 to eight total seats')
assert.ok(unifiedStageMigration.includes('greatest(v_capacity-1,0)'), 'Server seat enforcement must reserve the host position')
assert.ok(phase7Migration.includes('v_active + v_pending >= greatest(v_capacity - 1, 0)'), 'Guest seat enforcement must reserve the primary host seat without counting Co-Hosts')
assert.ok(!phase7Migration.includes('v_cohosts') && !phase7Migration.includes('v_pending_cohosts'), 'Guest seat enforcement must not count Co-Hosts or pending Co-Host invitations')
console.log('Reference-matched Multi-Guest layouts, independent Co-Host stage and guest-only seat enforcement passed.')
