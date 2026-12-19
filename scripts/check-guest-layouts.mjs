import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [app, data, styles, migration, packageJson, workflow, docs, layoutSettingsMigration, referenceCapacityMigration, correctionMigration] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/data.ts', 'utf8'),
  readFile('src/styles.css', 'utf8'),
  readFile('supabase/migrations/20261216051003_019_live_participation_hardening.sql', 'utf8'),
  readFile('package.json', 'utf8').then(JSON.parse),
  readFile('.github/workflows/ci.yml', 'utf8'),
  readFile('docs/FEATURE_COMPLETENESS.md', 'utf8'),
  readFile('supabase/migrations/20261219054018_20261219040000_independent_multi_guest_layout_seat_settings.sql', 'utf8'),
  readFile('supabase/migrations/20261219071347_multi_guest_reference_layout_capacities.sql', 'utf8'),
  readFile('supabase/migrations/20261219190000_correct_roundtable_one_guest_seat_capacity.sql', 'utf8'),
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
  ['Roundtable 1', 9], ['Roundtable 2', 9], ['Spotlight', 9],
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
  'multi-guest-audio-stage',
  'circularAudioSeats',
  "supabase.rpc('set_tikora_multi_guest_layout'",
  ".eq('host_id', session.user.id)",
  "setLayout(layoutFromDatabase(roomRecord.multi_guest_layout))",
  'LiveKitParticipantVideo room={liveKitRoom} identity={participant.id}',
  'SEPARATE GUEST PARTICIPATION',
  'Guest capacity',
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
  assert.ok(referenceCapacityMigration.includes("when '" + layout + "' then " + maximum), 'Database layout maximum differs from reference: ' + layout)
}
assert.ok(referenceCapacityMigration.includes('p_limit > 10'), 'Room-wide guest capacity must permit ten guests')
assert.ok(referenceCapacityMigration.includes('multi_guest_limit between 1 and 10'), 'Room-wide database constraint must permit ten guests')
assert.ok(referenceCapacityMigration.includes('least(v_global_limit,v_max,coalesce'), 'Saved layout settings must never exceed the current layout maximum')
assert.equal((correctionMigration.match(/when 'Roundtable 1' then 9/g) || []).length, 3, 'Existing databases must receive the nine-seat Roundtable 1 correction across all server capacity paths')
assert.ok(app.includes('{!multiGuestEnabled && <div className={\'room-stage stage-hosts \''), 'The separate host stage must be hidden while the unified Multi-Guest stage is active')
assert.ok(app.includes('const guestSeatCount = Math.max(0, seatCapacity - (hostParticipant ? 1 : 0))'), 'The host must occupy one existing reference seat, not add an extra seat')
assert.ok(app.includes('Array.from({ length: guestSeatCount }'), 'Only the remaining reference seats may be rendered for guests')
assert.ok(app.includes('guestSeatCapacityForLayout'), 'The same layout/global-capacity calculation must power seat counts, previews and invitations')
assert.ok(app.includes('Up to {option.slots} guest seats'), 'Layout chooser must display the correct reference maximum')
assert.ok(app.includes('<option value={10}>10 guests</option>'), 'Global capacity selector must offer ten guests')
console.log('Reference-matched Multi-Guest seat counts, nine layouts, seat settings, grid previews, circular audio seats and server enforcement passed.')
