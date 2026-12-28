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
  assert.match(migration, new RegExp('create table public\\.' + table + '\\b', 'i'), table + ' inventory table must exist.')
  assert.match(migration, new RegExp('alter table public\\.' + table + ' enable row level security', 'i'), table + ' must enable RLS.')
}
assert.match(migration, /revoke all on table[\\s\\S]*from public, anon, authenticated/i, 'Camera and sensor metadata must deny public and anonymous access.')
assert.match(migration, /grant all on table[\\s\\S]*to service_role/i, 'Trusted ingestion must be server-managed.')
assert.match(migration, /tikora_network_private\\.tikora_network_has_workspace_role/g, 'Read policies must enforce existing TIKORA workspace membership.')
assert.match(migration, /tikora_vision_layouts_owner_insert[\\s\\S]*owner_user_id = \(select auth\\.uid\(\)\)/, 'Layout creation must be scoped to its authenticated owner.')
assert.match(migration, /tikora_vision_layouts_owner_update[\\s\\S]*with check[\\s\\S]*owner_user_id = \(select auth\\.uid\(\)\)/, 'Layout updates must not allow owner reassignment.')
assert.doesNotMatch(migration, /stream_url|rtsp_url|camera_password|camera_secret|credential_value/i, 'Raw camera URLs and credentials must not be stored in this schema.')
assert.match(migration, /opaque storage keys|opaque storage keys/i, 'Recording metadata must document that signed playback is handled separately.')

assert.match(app, /import TikoraVisionFeature from '\.\/TikoraVisionFeature'/, 'Vision must be wired into the TIKORA application.')
assert.match(app, /type Screen = [^\\n]*'vision'/, 'Vision must have a typed application route.')
assert.match(app, /registeredScreens:[\\s\\S]*?'vision'/, 'Vision must be registered for route persistence.')
assert.match(app, /immersiveScreens:[\\s\\S]*?'vision'/, 'Vision must use the full-viewport feature shell.')
assert.match(app, /sessionRequiredScreens = new Set<Screen>\\(\\[[\\s\\S]*?'vision'/, 'Vision must require a real TIKORA session.')
assert.match(app, /id: 'vision', icon: 'camera', label: 'TIKORA Vision'/, 'Vision must appear in primary navigation with its dedicated icon.')
assert.match(app, /screen === 'vision' && \(session \? <TikoraVisionFeature/, 'Vision must mount behind the authenticated route.')
assert.match(fullscreen, /tikora-feature-fullscreen-vision[\\s\\S]*?\.tv-shell/, 'Vision must own a full-screen scrollable workspace.')
assert.match(iconLibrary, /name: 'camera'[\\s\\S]*?camera:/, 'The navigation camera icon must have registered SVG artwork.')

assert.match(feature, /tikora_network_workspaces/, 'Vision must reuse TIKORA Network workspace membership.')
assert.match(feature, /tikora_vision_cameras/, 'Vision must read its camera inventory from the Vision schema.')
assert.match(feature, /tikora_vision_sensors/, 'Vision must read sensor inventory.')
assert.match(feature, /tikora_vision_events/, 'Vision must read event history.')
assert.match(feature, /tikora_vision_recordings/, 'Vision must read recording metadata.')
assert.match(feature, /tikora_vision_layouts/, 'Vision must persist user camera-wall layouts.')
assert.match(feature, /postgres_changes/, 'Vision must subscribe to Realtime inventory and event updates.')
assert.match(feature, /No authorised video stream/, 'The interface must not fabricate live camera footage.')
assert.match(feature, /Camera media gateway not connected/, 'The interface must disclose the missing media service.')
assert.match(feature, /disabled title=/, 'Unavailable PTZ, audio and playback actions must remain disabled until the media service exists.')
assert.match(feature, /onOpenNetwork/, 'Vision must link users to existing gateway workspace management.')
assert.match(feature, /isMissingVisionSchema/, 'The interface must fail gracefully before the migration is deployed.')
assert.match(styles, /@media\(max-width:850px\)/, 'Vision must adapt to tablet and narrow screens.')
assert.match(styles, /@media\(max-width:560px\)/, 'Vision must adapt to mobile screens.')
assert.ok(packageJson.scripts?.['check:vision-foundation'] === 'node scripts/check-vision-foundation.mjs', 'The Vision foundation check must be registered.')
assert.match(workflow, /npm run check:vision-foundation/, 'Vision foundation verification must run in CI.')

console.log('Verified: migration manifest integrity, workspace-scoped RLS, private camera metadata, authenticated app routing, responsive camera-wall UI, honest unavailable-media states and CI wiring.')
