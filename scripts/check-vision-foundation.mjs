import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadVerifiedMigrationSet } from './migration-manifest.mjs'

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8')
const [app, feature, styles, fullscreen, iconLibrary, packageJson, workflow, migration] = await Promise.all([
  read('src/App.tsx'),
  read('src/TikoraVisionFeature.tsx'),
  read('src/tikora-vision.css'),
  read('src/feature-fullscreen.css'),
  read('src/TikoraIcon3D.tsx'),
  read('package.json').then(JSON.parse),
  read('.github/workflows/ci.yml'),
  read('supabase/migrations/236_Tikora_Vision_Camera_Inventory_And_Layouts.sql'),
])

const { entries } = await loadVerifiedMigrationSet()
const latest = entries.at(-1)
assert.equal(latest?.sequence, 236, 'Vision migration must be the next canonical migration.')
assert.equal(latest?.version, '20261228090000', 'Vision migration must have a unique timestamp after migration 235.')
assert.equal(latest?.file, '236_Tikora_Vision_Camera_Inventory_And_Layouts.sql')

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
assert.ok(app.includes("'admin', 'academy', 'meetwave', 'gamewave', 'recharge', 'network', 'vision', 'themes'"), 'Vision must use the full-viewport feature shell.')
assert.ok(app.includes("'meetwave', 'gamewave', 'academy', 'recharge', 'network', 'vision', 'money-movement', 'wallet'"), 'Vision must require a real TIKORA session.')
assert.ok(app.includes("{ id: 'vision', icon: 'camera', label: 'TIKORA Vision' }"), 'Vision must appear in primary navigation with its dedicated icon.')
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
assert.ok(feature.includes('isMissingVisionSchema'), 'The interface must fail gracefully before the migration is deployed.')
assert.ok(styles.includes('@media(max-width:850px)') && styles.includes('@media(max-width:560px)'), 'Vision must adapt to tablet and mobile screens.')
assert.equal(packageJson.scripts?.['check:vision-foundation'], 'node scripts/check-vision-foundation.mjs', 'The Vision foundation check must be registered.')
assert.ok(workflow.includes('npm run check:vision-foundation'), 'Vision foundation verification must run in CI.')

console.log('Verified: migration manifest integrity, workspace-scoped RLS, private camera metadata, authenticated app routing, responsive camera-wall UI, honest unavailable-media states and CI wiring.')
