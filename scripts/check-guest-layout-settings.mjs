import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, data, migration, css, correctionMigration] = await Promise.all([
  readFile('src/App.tsx','utf8'),
  readFile('src/data.ts','utf8'),
  readFile('supabase/migrations/20261219071347_multi_guest_reference_layout_capacities.sql','utf8'),
  readFile('supabase/migrations/20261219190000_correct_roundtable_one_guest_seat_capacity.sql','utf8'),
  readFile('src/styles.css','utf8'),
])
assert.ok(app.includes('multiGuestEnabled && ('), 'The Multi-Guest stage must show configured seats before the first guest joins')
assert.ok(app.includes('Array.from({ length: seatCapacity }'), 'Render one visible seat for every configured capacity slot')
assert.ok(app.includes('guestSeatCapacityForLayout'), 'Stage, selector and invite controls must use the same effective capacity calculation')
assert.ok(app.includes('guest-seat-empty'), 'Unoccupied guest seats must remain visible and inviteable')
assert.ok(css.includes('.guest-seat-empty'), 'Empty guest seats need a dedicated non-overlapping visual treatment')
for (const layout of ['side-by-side','fixed-grid','fluid-grid','fixed-panel','fluid-panel','full-screen','roundtable-1','roundtable-2','spotlight']) {
  assert.ok(css.includes('.multi-guest-layout-' + layout + ' .multi-guest-stage-grid'), 'Missing independent seat geometry for ' + layout)
}

 
assert.ok(css.includes('.multi-guest-layout-fluid-panel .multi-guest-stage-grid .stage-tile:first-child {'), 'Fluid Panel must retain a full-stage background guest seat')
assert.ok(css.includes('grid-area: 2 / 2 / 3 / 3;') && css.includes('grid-area: 3 / 2 / 4 / 3;'), 'Fluid Panel must overlay the two compact seats at the lower right')
assert.ok(css.includes('.multi-guest-layout-roundtable-2 .multi-guest-stage-grid .stage-tile:first-child {') && css.includes('grid-column: 2;'), 'Roundtable 2 must reserve the central tall seat')
assert.ok(css.includes('.multi-guest-layout-spotlight .multi-guest-stage-grid .stage-tile:first-child {') && css.includes('grid-column: 1 / -1;'), 'Spotlight must place the primary seat across the top')
assert.ok(css.includes('.multi-guest-layout-side-by-side .multi-guest-stage-grid .stage-tile:nth-child(-n+2)'), 'Side by Side must preserve its two wide top seats')

for (const name of ['Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight']) {
  assert.ok(data.includes("name: '"+name+"'"), 'Layout catalogue must retain: '+name)
  assert.ok(migration.includes(name), 'Server must validate layout: '+name)
}
for (const token of ['seatCapacity','seatsLocked','showParticipantNames','circularAudioSeats']) {
  assert.ok(app.includes(token), 'UI is missing per-layout setting: '+token)
  assert.ok(migration.includes(token), 'Database is missing per-layout setting: '+token)
}
for (const token of ['set_tikora_multi_guest_layout_settings','set_tikora_multi_guest_layout','enforce_tikora_multi_guest_seat_settings']) assert.ok(migration.includes(token))
assert.ok(css.includes('.multi-guest-audio-stage .stage-tile'), 'Audio-only guest seats must render as circular seats')
assert.ok(app.includes('multi_guest_layout_settings'), 'Room settings must load persisted per-layout settings')
assert.ok(app.includes("supabase.rpc('set_tikora_multi_guest_layout'"), 'Layout changes must use the host-authorized RPC')

const expectedMaxima = [
  "when 'Side by Side' then 10", "when 'Fixed Grid' then 9", "when 'Fluid Grid' then 3",
  "when 'Fixed Panel' then 4", "when 'Fluid Panel' then 3", "when 'Full Screen' then 1",
  "when 'Roundtable 1' then 9", "when 'Roundtable 2' then 9", "when 'Spotlight' then 9",
]
for (const maximum of expectedMaxima) assert.ok(migration.includes(maximum), 'Missing database maximum: ' + maximum)
assert.equal((correctionMigration.match(/when 'Roundtable 1' then 9/g) || []).length, 3, 'Production correction migration must update every server-side Roundtable 1 capacity path')
assert.ok(migration.includes('least(v_global_limit,v_max,coalesce'), 'Effective capacity must be clamped to the selected layout maximum')
assert.ok(migration.includes('p_limit > 10'), 'Global room limit must permit ten guest seats')
assert.ok(data.includes("name: 'Side by Side'") && data.includes('slots: 10'), 'Side by Side must expose ten reference seats')

console.log('Reference-matched guest seat maxima, saved settings, responsive seat geometry and server capacity checks passed.')
