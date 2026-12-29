import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadVerifiedMigrationSet } from './migration-manifest.mjs'

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8')
const [app, feature, styles, fullscreen, iconLibrary, packageJson, workflow, migration, gatewayMigration] = await Promise.all([
  read('src/App.tsx'),
  read('src/TikoraVisionFeature.tsx'),
  read('src/tikora-vision.css'),
  read('src/feature-fullscreen.css'),
  read('src/TikoraIcon3D.tsx'),
  read('package.json').then(JSON.parse),
  read('.github/workflows/ci.yml'),
  read('supabase/migrations/236_Tikora_Vision_Camera_Inventory_And_Layouts.sql'),
  read('supabase/migrations/237_Tikora_Vision_Independent_Gateway_Enrollment.sql'),
])

const { entries } = await loadVerifiedMigrationSet()
const visionGateway = entries.find((entry) => entry.file === '237_Tikora_Vision_Independent_Gateway_Enrollment.sql')
assert.equal(visionGateway?.sequence, 237, 'Vision gateway enrollment must retain its canonical migration sequence.')
assert.equal(visionGateway?.version, '20261228093355', 'Vision gateway migration must match the native production version after migration 236.')
const latest = entries.at(-1)
assert.ok(latest && latest.sequence >= 237, 'The canonical migration manifest must retain Vision gateway enrollment and all later additive migrations.')

for (const table of [
  'tikora_vision_cameras',
  'tikora_vision_sensors',
  'tikora_vision_events',
  'tikora_vision_recordings',
  'tikora_vision_layouts',
]) {
  assert.ok(migration.includes('create table public.' + table + ' ('), table + ' inventory table must exist.')
  assert.ok(migration.includes('alter table public.' + table + ' enable row level security;'), table + ' must enable RLS.')
}
assert.ok(migration.includes('from public, anon, authenticated;'), 'Camera and sensor metadata must deny public and anonymous access.')
assert.ok(migration.includes('to service_role;'), 'Trusted ingestion must be server-managed.')
assert.ok(migration.includes('tikora_network_private.tikora_network_has_workspace_role'), 'Read policies must enforce existing TIKORA workspace membership.')
assert.ok(migration.includes('tikora_vision_layouts_owner_insert'), 'Layout creation must have an owner-scoped policy.')
assert.ok(migration.includes('tikora_vision_layouts_owner_update'), 'Layout updates must have an owner-scoped policy.')
assert.ok(migration.includes('owner_user_id = (select auth.uid())'), 'Layout management must bind ownership to the verified TIKORA user.')
assert.doesNotMatch(migration, /stream_url|rtsp_url|camera_password|camera_secret|credential_value/i, 'Raw camera URLs and credentials must not be stored in this schema.')

assert.ok(app.includes("import TikoraVisionFeature from './TikoraVisionFeature'"), 'Vision must be wired into the TIKORA application.')
assert.ok(app.includes("'modes-routines' | 'network' | 'vision' | 'themes'"), 'Vision must have a typed application route.')
assert.ok(app.includes("'modes-routines', 'network', 'vision', 'themes'"), 'Vision must be registered for route persistence.')
assert.ok(app.includes("'admin', 'academy', 'meetwave', 'gamewave', 'streambay', 'recharge', 'network', 'vision', 'themes'"), 'Vision must use the full-viewport feature shell.')
const sessionRequiredScreens = app.match(/const sessionRequiredScreens = new Set<Screen>\(\[([^\]]+)\]\)/)?.[1] ?? ''
assert.ok(
  ['meetwave', 'gamewave', 'streambay', 'academy', 'recharge', 'network', 'vision', 'money-movement', 'wallet']
    .every((screen) => sessionRequiredScreens.includes("'" + screen + "'")),
  'Vision must require a real TIKORA session.',
)
assert.ok(app.includes("{ id: 'vision', icon: 'camera', label: 'TIKORA Vision' }"), 'Vision must appear in primary navigation with its dedicated icon.')
assert.ok(app.includes("title: 'Tools & Support', icon: 'settings', screenIds: ['network', 'vision'"), 'Vision must be discoverable in the expandable Tools & Support menu and All Features directory.')
assert.ok(app.includes("<TikoraVisionFeature session={session} onClose={() => setScreen('home')} onOpenNetwork={() => setScreen('network')} />"), 'Vision must mount behind the authenticated route.')
assert.ok(fullscreen.includes('tikora-feature-fullscreen-vision') && fullscreen.includes('.tv-shell'), 'Vision must own a full-screen scrollable workspace.')
assert.ok(iconLibrary.includes("{ name: 'camera', label: 'Camera'") && iconLibrary.includes('camera: <'), 'The navigation camera icon must have registered SVG artwork.')

assert.ok(feature.includes('tikora_network_workspaces'), 'Vision must reuse TIKORA Network workspace membership.')
assert.ok(feature.includes('tikora_vision_cameras'), 'Vision must read its camera inventory from the Vision schema.')
assert.ok(feature.includes('tikora_vision_sensors'), 'Vision must read sensor inventory.')
assert.ok(feature.includes('tikora_vision_events'), 'Vision must read event history.')
assert.ok(feature.includes('tikora_vision_recordings'), 'Vision must read recording metadata.')
assert.ok(feature.includes('tikora_vision_layouts'), 'Vision must persist user camera-wall layouts.')
assert.ok(feature.includes('postgres_changes'), 'Vision must subscribe to Realtime inventory and event updates.')
assert.ok(feature.includes('No authorised video stream'), 'The interface must not fabricate live camera footage.')
assert.ok(feature.includes('Camera media gateway not connected'), 'The interface must disclose the missing media service.')
assert.ok(feature.includes('disabled title='), 'Unavailable PTZ, audio and playback actions must remain disabled until the media service exists.')
assert.ok(feature.includes('onOpenNetwork'), 'Vision must link users to existing gateway workspace management.')
assert.ok(feature.includes("const [activeSection, setActiveSection] = useState('tv-overview')"), 'Vision must maintain its own active section state.')
assert.ok(feature.includes('const navigateToSection = useCallback'), 'Vision menu actions must use in-feature navigation rather than browser hash routing.')
assert.ok(feature.includes('setActiveSection(sectionId)'), 'Vision menu actions must switch the active page.')
assert.ok(!feature.includes("scrollIntoView({ behavior: 'smooth'"), 'Vision navigation must not scroll between sections.')
assert.ok(feature.includes('data-active-section={activeSection}'), 'Vision must expose the active page to its page-layout styles.')
assert.ok(styles.includes('.tv-content[data-active-section="tv-overview"]') && styles.includes('.tv-content[data-active-section="tv-camera-wall"]') && styles.includes('.tv-content[data-active-section="tv-sensors"]') && styles.includes('.tv-content[data-active-section="tv-events"]') && styles.includes('.tv-content[data-active-section="tv-recordings"]') && styles.includes('.tv-content[data-active-section="tv-device-readiness"]') && styles.includes('.tv-content[data-active-section="tv-gateways"]'), 'Every Vision menu destination, including Overview, must have its own isolated page view.')
for (const [sectionId, label] of [
  ['tv-overview', 'Overview'],
  ['tv-camera-wall', 'Live camera wall'],
  ['tv-sensors', 'Sensors & automation'],
  ['tv-events', 'Events & alerts'],
  ['tv-recordings', 'Recording library'],
  ['tv-device-readiness', 'Device readiness'],
  ['tv-gateways', 'Gateways'],
]) {
  assert.ok(feature.includes("navigateToSection('" + sectionId + "')"), label + ' must open its own Vision section.')
}
assert.ok(!/<a[^>]+href="#tv-/.test(feature), 'Vision internal navigation must not create hash-only browser history entries.')
assert.ok(styles.includes('.tv-sidebar-nav button') && styles.includes('.tv-sidebar-nav button:focus-visible'), 'Vision navigation controls must be styled and keyboard accessible.')
assert.ok(styles.includes('@media(max-width:850px){.tv-sidebar{display:flex') && styles.includes('.tv-sidebar-nav{display:flex;gap:6px;overflow-x:auto'), 'The full Vision section menu must remain available as a horizontally scrollable menu on mobile.')
assert.ok(app.includes("currentScreen === 'vision' && window.location.hash.startsWith('#tv-')"), 'Legacy Vision hash-history entries must not send users to Home.')
assert.ok(feature.includes('isMissingVisionSchema'), 'The interface must fail gracefully before the migration is deployed.')
assert.ok(styles.includes('@media(max-width:850px)') && styles.includes('@media(max-width:560px)'), 'Vision must adapt to tablet and mobile screens.')
assert.equal(packageJson.scripts?.['check:vision-foundation'], 'node scripts/check-vision-foundation.mjs', 'The Vision foundation check must be registered.')
assert.ok(workflow.includes('npm run check:vision-foundation'), 'Vision foundation verification must run in CI.')

assert.ok(gatewayMigration.includes('create table public.tikora_vision_gateways'), 'CCTV gateways must have an independent identity table.')
assert.ok(gatewayMigration.includes('tikora_vision_gateway_pairing_sessions'), 'Vision gateway pairing must use one-time pairing sessions.')
assert.ok(gatewayMigration.includes('tikora_vision_gateway_nonces'), 'Signed gateway requests must have a replay-protection nonce ledger.')
assert.ok(gatewayMigration.includes('tikora_vision_claim_gateway_pairing'), 'Pairing claims must be atomic and server-managed.')
assert.ok(gatewayMigration.includes('tikora_vision_complete_gateway_pairing'), 'Pairing completion must be atomic and server-managed.')
assert.ok(gatewayMigration.includes('tikora_vision_register_gateway_nonce'), 'Signed gateway requests must consume nonces atomically.')
assert.ok(gatewayMigration.includes('tikora_vision_revoke_gateway'), 'Workspace owners and admins must be able to revoke Vision gateways.')
assert.ok(gatewayMigration.includes("set state = 'offline', updated_at = now()"), 'Gateway revocation must mark associated cameras and sensors offline.')
assert.ok(gatewayMigration.includes('public.tikora_vision_gateways(workspace_id, id)'), 'Camera and sensor inventory must reference Vision gateways, not Network host agents.')
assert.ok(!gatewayMigration.includes('public.tikora_network_gateways'), 'Vision camera gateway identities must remain separate from TIKORA Network host gateways.')
assert.ok(gatewayMigration.includes('from public, anon, authenticated;'), 'Pairing challenges and nonce rows must be inaccessible to browser roles.')
assert.ok(gatewayMigration.includes('alter publication supabase_realtime add table public.tikora_vision_gateways;'), 'Vision gateway status must publish to Supabase Realtime.')


console.log('Verified: migration manifest integrity, workspace-scoped RLS, private camera metadata, authenticated app routing, responsive camera-wall UI, honest unavailable-media states and CI wiring.')
