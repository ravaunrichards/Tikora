import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const host = read("../src/App.tsx");
const feature = read("../src/GameWaveFeature.tsx");
const workspace = read("../src/gamewave/App.tsx");
const iconLibrary = read("../src/TikoraIcon3D.tsx");

test("GameWave is a permanent registered TIKORA destination", () => {
  assert.match(host, /type Screen\s*=.*'gamewave'/);
  assert.match(host, /registeredScreens: readonly Screen\[\]/);
  assert.match(host, /\{ id: 'gamewave', icon: 'gamewave', label: 'GameWave' \}/);
  assert.match(iconLibrary, /name: 'gamewave', label: 'GameWave', category: 'Gaming'/);
  assert.match(iconLibrary, /gamewave: <><path/);
  assert.match(host, /screen === 'gamewave' && \(gameWaveControl\.maintenance_mode/);
});

test("starting a Mobile gaming LIVE automatically opens GameWave", () => {
  assert.match(host, /roomMode === 'mobile_gaming' && gameWaveControl\.is_enabled && !gameWaveControl\.maintenance_mode \? 'gamewave' : 'live'/);
  assert.match(host, /liveSession=\{activeRoom\?\.mode === 'Mobile gaming'/);
  assert.match(host, /room: liveKitRoom/);
});

test("embedded GameWave binds to TIKORA's existing Supabase client", () => {
  assert.match(feature, /import \{ supabase \} from "\.\/lib\/supabase"/);
  assert.match(feature, /bindTikoraSupabaseClient\(supabase\)/);
  assert.match(feature, /<GameWaveApp embedded liveSession=\{liveSession\}/);
});

test("embedded broadcast uses the host-provided TIKORA room and never mounts a second publisher", () => {
  const broadcast = workspace.slice(workspace.indexOf('{tab === "broadcast"'), workspace.indexOf('{tab === "layouts"'));
  assert.match(broadcast, /embedded \? \(/);
  assert.match(broadcast, /liveSession\.room\?\.state/);
  assert.match(broadcast, /does not create a second LiveKit room/);
  const embeddedBranch = broadcast.slice(0, broadcast.indexOf(': ('));
  assert.doesNotMatch(embeddedBranch, /<LiveKitBroadcastRoom/);
  assert.doesNotMatch(embeddedBranch, /<BroadcastSessionControl/);
});

test("ending or leaving the TIKORA LIVE session remains host-owned", () => {
  assert.match(host, /onExit=\{\(\) => setScreen\(activeRoom \? 'live' : 'home'\)\}/);
  assert.match(workspace, /TIKORA remains responsible for media, permissions, reconnects and ending the broadcast/);
});

test("GameWave availability is controlled by audited TIKORA Admin Centre settings", () => {
  const admin = read("../src/AdminCentre.tsx");
  const controls = read("../src/GameWaveAdminControls.tsx");
  const migration = read("../supabase/migrations/208_Tikora_GameWave_Admin_Controls.sql");
  const manifest = JSON.parse(read("../supabase/migration-manifest.json"));
  assert.match(admin, /GameWaveAdminControls/);
  assert.match(controls, /admin_get_feature_controls/);
  assert.match(controls, /admin_set_feature_control/);
  assert.match(migration, /perform public\.require_tikora_admin\(\)/);
  assert.match(migration, /tikora_admin_audit_log/);
  assert.equal(manifest.entries.at(-1).sequence, 208);
  assert.equal(manifest.entries.at(-1).file, "208_Tikora_GameWave_Admin_Controls.sql");
  assert.match(host, /gameWaveControl\.is_enabled/);
  assert.match(host, /gameWaveControl\.maintenance_mode/);
});

test("integrated GameWave inherits TIKORA public configuration and never ships server secrets", () => {
  const envExample = read("../.env.example");
  const adapter = read("../src/gamewave/lib/supabase.ts");
  assert.match(envExample, /^VITE_GAMEWAVE_MODE=tikora$/m);
  assert.match(envExample, /^VITE_SUPABASE_URL=/m);
  assert.match(envExample, /^VITE_SUPABASE_PUBLISHABLE_KEY=/m);
  assert.match(envExample, /^VITE_LIVEKIT_URL=/m);
  assert.match(adapter, /import\.meta\.env\.VITE_SUPABASE_URL/);
  assert.match(adapter, /VITE_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(adapter, /bindTikoraSupabaseClient/);
  assert.doesNotMatch(adapter, /LIVEKIT_API_SECRET|SUPABASE_SERVICE_ROLE_KEY/);
});


test("GameWave integration preserves the current TIKORA Academy and Settings destinations", () => {
  assert.match(host, /import TikoraAcademyFeature from '\.\/TikoraAcademyFeature'/);
  assert.match(host, /screen === 'academy' && <TikoraAcademyFeature/);
  assert.match(host, /\{ id: 'academy', icon: 'academy', label: 'Academy' \}/);
  assert.match(host, /\{ id: 'settings', icon: 'settings', label: 'Settings & Privacy' \}/);
  assert.match(iconLibrary, /name: 'academy', label: 'Tikora Academy'/);
});
