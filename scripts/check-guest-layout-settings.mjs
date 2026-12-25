import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, stage, data, referenceCapacityMigration, correctionMigration, css, unifiedStageMigration, phase7Migration] = await Promise.all([
  readFile('src/App.tsx', 'utf8'),
  readFile('src/TikoraLiveVideoStage.tsx', 'utf8'),
  readFile('src/data.ts', 'utf8'),
  readFile('supabase/migrations/057_Multi_Guest_Reference_Layout_Capacities.sql', 'utf8'),
  readFile('supabase/migrations/071_Correct_Roundtable_One_Guest_Seat_Capacity.sql', 'utf8'),
  readFile('src/styles.css', 'utf8'),
  readFile('supabase/migrations/058_Unify_Guest_Stage_Host_Seats.sql', 'utf8'),
  readFile('supabase/migrations/098_Independent_Cohost_Capacity.sql', 'utf8'),
])

assert.ok(app.includes('multiGuestEnabled={multiGuestEnabled}'), 'The new stage must receive Multi-Guest enablement')
assert.ok(app.includes('seatCapacity={guestSeatCapacityForLayout(activeRoom.mode === \'Mobile gaming\' ? gameWaveStageLayout : layout, guestLayoutSettings, multiGuestLimit)}'), 'Stage capacity must follow the actual local GameWave stage layout while other rooms use their selected room layout')
assert.ok(stage.includes('multiGuestEnabled && ('), 'The unified Multi-Guest stage must remain visible before the first guest joins')
assert.ok(stage.includes('Array.from({ length: guestSeatCapacity }'), 'Render exactly the configured number of total seat positions')
assert.ok(stage.includes('guest-seat-empty') && stage.includes('onInviteGuest'), 'Unoccupied positions must remain visible as inviteable seats')
assert.ok(stage.includes("const guests = participants.filter((participant) => participant.role === 'Guest' && participant.initials !== '+')") && !stage.includes('...coHosts,'), 'The Multi-Guest grid must contain guests without placing Co-Hosts into guest seats')
assert.ok(stage.includes('seatCapacity - (coHostSessionActive ? 1 : 0)'), 'The primary host seat must remain reserved when Co-Hosts occupy their own stage')
assert.ok(app.includes('Total seats (host included)'), 'Per-layout settings must label the total seats, including the host')
assert.ok(app.includes("useSavedState<AudioOnlyGuestLayout>('tikora.live.audioOnlyGuestLayout', 'Grid Seat')"), 'Audio-only layout selection must persist independently')
assert.ok(app.includes("audioOnlyGuestLayout === 'Round Seat'") && app.includes("audioOnlyGuestLayout === 'Grid Seat'"), 'Audio-only must offer both independent seat layouts')
assert.ok(stage.includes("audioOnlyGuestLayout === 'Round Seat' ? ' is-audio-round-seats' : ''") && !stage.includes('is-audio-grid-seats'), 'Only the circular Round Seat gets a dedicated class; Grid Seat keeps the selected reference layout')
assert.ok(stage.includes('data-layout={layout}') && stage.includes('data-audio-layout'), 'Audio-only Grid Seat must retain the same selected reference layout metadata as Video + LIVE')
assert.ok(!app.includes('circularAudioSeats=') && !app.includes('Round audio seats</strong>'), 'Audio-only layout choices must not be stored in per-video-layout settings')
assert.ok(css.includes('.tikora-live-guest-stage.is-audio-round-seats .tikora-live-guest-grid') && css.includes('border-radius: 50%'), 'Round Seat must retain its separate circular styling')
assert.ok(!css.includes('.tikora-live-guest-stage.is-audio-round-seats .tikora-live-guest-grid {'), 'Round Seat must not replace the selected reference grid geometry')
assert.ok(css.includes('.tikora-live-guest-stage.is-audio-round-seats .tikora-live-guest-grid > .tikora-live-video-tile') && css.includes('justify-self: center;') && css.includes('border-radius: 50%'), 'Only the individual Round Seat tiles become centered circles within reference-defined positions')

for (const layout of ['Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight']) {
  assert.ok(css.includes('.tikora-live-guest-stage[data-layout=\"' + layout + '\"] .tikora-live-guest-grid'), 'Missing new reference grid styling for ' + layout)
}
assert.ok(css.includes('.tikora-live-guest-stage[data-layout=\"Side by Side\"] .tikora-live-guest-grid'), 'Side by Side must have two wide top seats')
assert.ok(css.includes('.tikora-live-guest-stage[data-layout=\"Roundtable 1\"] .tikora-live-guest-grid') && css.includes('grid-template-columns: repeat(2,minmax(0,1fr))'), 'Roundtable 1 must have two columns of four seats')
assert.ok(css.includes('.tikora-live-guest-stage[data-layout=\"Fluid Panel\"] .tikora-live-guest-grid .tikora-live-video-tile:not(:first-child)'), 'Fluid Panel must preserve its compact secondary seats')
assert.ok(css.includes('grid-area: 2 / 2 / 3 / 3;') && css.includes('grid-area: 3 / 2 / 4 / 3;'), 'Fluid Panel must overlay its two compact seats at lower right')
assert.ok(css.includes('.tikora-live-guest-stage[data-layout=\"Roundtable 2\"] .tikora-live-guest-grid') && css.includes('grid-column: 2;'), 'Roundtable 2 must reserve the central tall seat')
assert.ok(css.includes('.tikora-live-guest-stage[data-layout=\"Spotlight\"] .tikora-live-guest-grid .tikora-live-video-tile:first-child') && css.includes('grid-column: 1 / -1;'), 'Spotlight must place its primary seat across the top')
assert.ok(css.includes('.tikora-live-guest-stage {') && css.includes('flex: 1 1 auto;'), 'The unified grid must fill the available LIVE canvas')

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


const referenceFitCss = css.slice(css.lastIndexOf('/* Reference-locked Multi-Guest viewport fit and seat geometry. */'))
assert.ok(referenceFitCss.startsWith('/* Reference-locked Multi-Guest viewport fit and seat geometry. */'), 'Append the final reference-locked viewport rules after legacy responsive rules')
const stageViewportRule = referenceFitCss.slice(referenceFitCss.indexOf('.tikora-live-stage {'), referenceFitCss.indexOf('\n}', referenceFitCss.indexOf('.tikora-live-stage {')) + 2)
assert.ok(stageViewportRule.includes('min-height: 0') && stageViewportRule.includes('overflow: hidden'), 'The LIVE stage must fit the viewport without its own scrollbar')
assert.ok(referenceFitCss.includes('.tikora-live-stage > .tikora-live-guest-stage > .tikora-live-guest-grid') && referenceFitCss.includes('grid-auto-rows: minmax(0, 1fr)'), 'Guest seat rows must shrink into the available stage height')
assert.ok(referenceFitCss.includes('.tikora-live-stage .tikora-live-video-tile') && referenceFitCss.includes('min-height: 0'), 'Guest and empty seats must not enforce oversized minimum heights')
assert.ok(referenceFitCss.includes('.tikora-live-stage .tikora-live-video-placeholder {\n  min-height: 0;'), 'Audio-only placeholders must also fit the compact reference seats')
const requiredReferenceGeometry = [
  ['Side by Side', 'grid-template-columns: repeat(4, minmax(0, 1fr))', 'grid-template-rows: minmax(0, 2fr) repeat(2, minmax(0, 1fr))'],
  ['Fixed Grid', 'grid-template-columns: repeat(3, minmax(0, 1fr))', 'grid-template-rows: repeat(3, minmax(0, 1fr))'],
  ['Fluid Grid', 'grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr)', 'grid-row: 1 / span 2'],
  ['Fixed Panel', 'grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr)', 'grid-row: 1 / span 3'],
  ['Fluid Panel', 'grid-area: 1 / 1 / 4 / 3', 'grid-area: 2 / 2 / 3 / 3', 'grid-area: 3 / 2 / 4 / 3'],
  ['Full Screen', 'grid-template-columns: minmax(0, 1fr)', 'grid-template-rows: minmax(0, 1fr)'],
  ['Roundtable 1', 'grid-template-columns: repeat(2, minmax(0, 1fr))', 'grid-template-rows: repeat(4, minmax(0, 1fr))'],
  ['Roundtable 2', 'grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 1fr)', 'grid-row: 1 / span 4'],
  ['Spotlight', 'grid-template-columns: repeat(4, minmax(0, 1fr))', 'grid-column: 1 / -1'],
]
for (const [layout, ...tokens] of requiredReferenceGeometry) {
  assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="' + layout + '"] .tikora-live-guest-grid'), 'Missing final reference-fit layout selector: ' + layout)
  for (const token of tokens) assert.ok(referenceFitCss.includes(token), 'Reference-fit layout ' + layout + ' is missing geometry: ' + token)
}

for (const layout of ['Fluid Grid', 'Fixed Panel', 'Fluid Panel', 'Roundtable 2', 'Spotlight']) {
  assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="' + layout + '"] .tikora-live-guest-grid > .tikora-live-video-tile:first-child'), 'Specificity must override legacy video-tile placement for ' + layout)
  assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="' + layout + '"] .tikora-live-guest-grid > .guest-seat-empty:first-child'), 'Empty first seats must use the same reference placement for ' + layout)
}
assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Fluid Panel"] .tikora-live-guest-grid > .tikora-live-video-tile:nth-child(2)'), 'Fluid Panel occupied secondary seats must overlay the main tile')
assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Fluid Panel"] .tikora-live-guest-grid > .guest-seat-empty:nth-child(3)'), 'Fluid Panel empty secondary seats must retain the lower-right overlay')
assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Side by Side"] .tikora-live-guest-grid > :nth-child(-n+2)'), 'Side by Side must keep its two wide top seats')
assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Spotlight"] .tikora-live-guest-grid > .tikora-live-video-tile:first-child'), 'Spotlight occupied primary seat must keep its full-width reference placement')
assert.ok(referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Spotlight"] .tikora-live-guest-grid > .guest-seat-empty:first-child'), 'Spotlight empty primary seat must keep its full-width reference placement')
assert.ok(!referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Fixed Grid"] .tikora-live-guest-grid { grid-template-columns: repeat(2'), 'Mobile breakpoints must never collapse Fixed Grid to two columns')
assert.ok(!referenceFitCss.includes('.tikora-live-guest-stage[data-layout="Roundtable 1"] .tikora-live-guest-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }'), 'Mobile breakpoints must not replace the explicit Roundtable 1 reference rows')


assert.ok(app.includes("const [guestStageExpanded, setGuestStageExpanded] = useState(false)"), 'The expanded LIVE workspace state must be owned by the room UI')
assert.ok(app.includes("guestStageExpanded ? ' is-guest-stage-expanded' : ''"), 'Expansion must resize the complete LIVE workspace')
assert.ok(app.includes('guestStageExpanded={guestStageExpanded}') && app.includes('onToggleGuestStageExpanded='), 'The guest-stage expand control must toggle the room workspace')
assert.ok(app.includes('<aside className={gameWaveChatVisible ? "room-chat" : "room-chat gamewave-chat-hidden"}>') && app.includes('<div className="room-control-bar">'), 'Expanded workspace must retain the existing live chat and creator controls while allowing GameWave chat visibility')
assert.ok(stage.includes('guestStageExpanded: boolean') && stage.includes('onToggleGuestStageExpanded: () => void'), 'Guest stage expansion must be controlled by the room workspace')
assert.ok(stage.includes('onClick={onToggleGuestStageExpanded}') && stage.includes('Collapse full LIVE workspace'), 'Expand/collapse must expose the full LIVE workspace')
assert.ok(!stage.includes("guestStageExpanded ? ' is-expanded' : ''"), 'The guest-seat stage must not open a detached full-screen overlay')
const premiumRoundSeatCss = css.slice(css.lastIndexOf('/* Premium Audio-Only Round Seat:'))
assert.ok(premiumRoundSeatCss.includes('aspect-ratio: 1 / 1') && premiumRoundSeatCss.includes('max-width: 100%') && premiumRoundSeatCss.includes('max-height: 100%'), 'Round seats must size to their available reference cells without the former fixed 148px cap')
assert.ok(premiumRoundSeatCss.includes('is-audio-round-seats[data-layout="Fluid Panel"]') && premiumRoundSeatCss.includes('grid-area: 1 / 1 / 3 / 2;') && premiumRoundSeatCss.includes('grid-area: 2 / 2 / 3 / 3;'), 'Round Seat Fluid Panel must use a non-overlapping circular composition')
assert.ok(!premiumRoundSeatCss.includes('.tikora-live-guest-stage.is-audio-round-seats .tikora-live-guest-grid {'), 'Round Seat must not globally replace the selected reference layout')
assert.ok(premiumRoundSeatCss.includes('.room-workspace.is-guest-stage-expanded {') && premiumRoundSeatCss.includes('grid-template-columns: minmax(0, 1fr) minmax(280px'), 'Expanded desktop LIVE must dedicate space to the stage and a persistent chat panel')
assert.ok(premiumRoundSeatCss.includes('.room-workspace.is-guest-stage-expanded .room-control-bar') && premiumRoundSeatCss.includes('.room-workspace.is-guest-stage-expanded > .room-chat'), 'Expanded LIVE must keep creator controls and chat inside the usable viewport')
assert.ok(premiumRoundSeatCss.includes('grid-template-rows: minmax(0, 1fr) minmax(118px, 24dvh)') && premiumRoundSeatCss.includes('overflow-x: auto;'), 'Expanded mobile LIVE must retain a visible chat region and reachable compact controls')

console.log('Independent Co-Host publishing and host-inclusive Multi-Guest seat limits, reference counts and responsive geometry passed.')
