import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, data, referenceCapacityMigration, correctionMigration, css, unifiedStageMigration, phase7Migration] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/data.ts', 'utf8'),
  readFile('supabase/migrations/20261219071347_multi_guest_reference_layout_capacities.sql', 'utf8'),
  readFile('supabase/migrations/20261219093848_correct_roundtable_one_guest_seat_capacity.sql', 'utf8'),
  readFile('src/styles.css', 'utf8'),
  readFile('supabase/migrations/20261219080152_unify_guest_stage_host_seats.sql', 'utf8'),
  readFile('supabase/migrations/20261220235900_phase7_independent_cohost_capacity.sql', 'utf8'),
])

assert.ok(app.includes('multiGuestEnabled && ('), 'The unified Multi-Guest stage must remain visible before the first guest joins')
assert.ok(app.includes("const coHostSessionActive = participants.some((participant) => participant.role === 'Co-host') || activeRoom.participationRole === 'co_host'"), 'Co-Host participation must be detected independently of Multi-Guest')
assert.ok(app.includes('if (!coHostSessionActive)') && app.indexOf('const coHostSessionActive = participants.some') < app.indexOf('multiGuestEnabled && ('), 'The independent Co-Host stage must be rendered separately before the Multi-Guest grid')
assert.ok(app.includes('Array.from({ length: seatCapacity }'), 'Render exactly the configured number of total seat positions')
assert.ok(app.includes('guestSeatCapacityForLayout'), 'Stage, selector and invite controls must use the same reference capacity')
assert.ok(app.includes('guest-seat-empty'), 'Unoccupied positions must remain visible as inviteable seats')
assert.ok(app.includes("const guests = participants.filter((participant) => participant.role === 'Guest' && participant.initials !== '+')") && !app.includes('...coHosts,'), 'The Multi-Guest grid must contain guests without placing Co-Hosts into guest seats')
assert.ok(app.includes('coHostSessionActive ? Math.max(0, totalSeatCapacity - 1) : totalSeatCapacity'), 'The primary host seat must remain reserved when Co-Hosts occupy their own stage')
assert.ok(app.includes('Total seats (host included)'), 'Per-layout settings must label the total seats, including the host')
assert.ok(!app.includes('multi-guest-audio-stage'), 'Audio-only mode must not replace the reference grid with a separate circular stage')

for (const layout of ['side-by-side','fixed-grid','fluid-grid','fixed-panel','fluid-panel','full-screen','roundtable-1','roundtable-2','spotlight']) {
  assert.ok(css.includes('.multi-guest-layout-' + layout + ' .multi-guest-stage-grid'), 'Missing reference grid styling for ' + layout)
}
assert.ok(css.includes('.multi-guest-layout-side-by-side .multi-guest-stage-grid > .stage-tile:nth-child(-n+2)'), 'Side by Side must have two wide top seats')
assert.ok(css.includes('.multi-guest-layout-roundtable-1 .multi-guest-stage-grid') && css.includes('grid-template-rows: repeat(4,minmax(0,1fr))'), 'Roundtable 1 must have two columns of four seats')
assert.ok(css.includes('.multi-guest-layout-fluid-panel .multi-guest-stage-grid > .stage-tile:first-child'), 'Fluid Panel must preserve its full-stage primary seat')
assert.ok(css.includes('grid-area: 2 / 2 / 3 / 3;') && css.includes('grid-area: 3 / 2 / 4 / 3;'), 'Fluid Panel must overlay its two compact seats at lower right')
assert.ok(css.includes('.multi-guest-layout-roundtable-2 .multi-guest-stage-grid > .stage-tile:first-child') && css.includes('grid-column: 2;'), 'Roundtable 2 must reserve the central tall seat')
assert.ok(css.includes('.multi-guest-layout-spotlight .multi-guest-stage-grid > .stage-tile:first-child') && css.includes('grid-column: 1 / -1;'), 'Spotlight must place its primary seat across the top')
assert.ok(css.includes('.multi-guest-stage {') && css.includes('flex: 1 1 auto;') && css.includes('max-height: none;'), 'The unified grid must fill the available LIVE canvas')

for (const name of ['Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight']) {
  assert.ok(data.includes("name: '" + name + "'"), 'Layout catalogue must retain: ' + name)
  assert.ok(referenceCapacityMigration.includes(name), 'Database must validate layout: ' + name)
  assert.ok(unifiedStageMigration.includes(name), 'Forward migration must retain layout: ' + name)
}
for (const token of ['seatCapacity','seatsLocked','showParticipantNames','circularAudioSeats']) {
  assert.ok(app.includes(token), 'UI/default schema is missing layout setting: ' + token)
  assert.ok(referenceCapacityMigration.includes(token), 'Database is missing layout setting: ' + token)
}
for (const token of ['set_tikora_multi_guest_layout_settings','set_tikora_multi_guest_layout','enforce_tikora_multi_guest_seat_settings']) {
  assert.ok(referenceCapacityMigration.includes(token) || unifiedStageMigration.includes(token), 'Missing server function: ' + token)
}

const historicalMaxima = [
  "when 'Side by Side' then 10", "when 'Fixed Grid' then 9", "when 'Fluid Grid' then 3",
  "when 'Fixed Panel' then 4", "when 'Fluid Panel' then 3", "when 'Full Screen' then 1",
  "when 'Roundtable 1' then 9", "when 'Roundtable 2' then 9", "when 'Spotlight' then 9",
]
for (const maximum of historicalMaxima) assert.ok(referenceCapacityMigration.includes(maximum), 'Historical database maximum must remain immutable: ' + maximum)
assert.equal((correctionMigration.match(/when 'Roundtable 1' then 9/g) || []).length, 5, 'Current correction migration must update all five Roundtable 1 capacity branches')
assert.equal((unifiedStageMigration.match(/when ''Roundtable 1'' then 8/g) || []).length, 5, 'Forward migration must correct the three database paths and both Co-host invitation layout lookups')
assert.ok(unifiedStageMigration.includes('greatest(v_capacity-1,0)'), 'Database must reserve the first seat for the host')
assert.ok(phase7Migration.includes('drop trigger if exists enforce_tikora_cohost_unified_seat_capacity on public.live_participants'), 'Co-Host publishers must not be attached to the Multi-Guest seat trigger')
assert.ok(phase7Migration.includes("elsif tg_table_name = 'live_guest_participants' then"), 'Multi-Guest seat enforcement must process only guest membership tables')
assert.ok(phase7Migration.includes('v_active + v_pending >= greatest(v_capacity - 1, 0)'), 'Guest capacity must remain host-inclusive without counting Co-Hosts')
assert.ok(!phase7Migration.includes('v_cohosts') && !phase7Migration.includes('v_pending_cohosts'), 'Multi-Guest seat accounting must not count Co-Hosts or their invitations')
assert.ok(phase7Migration.includes('if p_enabled and p_limit - 1 < v_guests + v_pending then'), 'Multi-Guest settings must validate only guest occupancy')
assert.equal((phase7Migration.match(/set search_path = ''/g) || []).length, 3, 'All Phase 7 SECURITY DEFINER functions must pin an empty search path')
assert.ok(!phase7Migration.includes('v_current_hosts + v_pending_invites + v_active_guests + v_pending_guest_invites'), 'Co-Host invitations must not consume Multi-Guest capacity')
assert.ok(data.includes("name: 'Roundtable 1', detail: 'Eight balanced seats in two columns of four', slots: 8"), 'Roundtable 1 catalogue must match its eight-seat reference')
assert.ok(data.includes("name: 'Side by Side'") && data.includes('slots: 10'), 'Side by Side must expose ten total seats')
assert.ok(referenceCapacityMigration.includes('p_limit > 10'), 'Room-wide seat limit must permit ten total seats')

console.log('Independent Co-Host publishing and host-inclusive Multi-Guest seat limits, reference counts and responsive geometry passed.')
