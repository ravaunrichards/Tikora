import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const host = read("../src/App.tsx");
const feature = read("../src/GameWaveFeature.tsx");
const workspace = read("../src/gamewave/App.tsx");

test("GameWave is a permanent registered TIKORA destination", () => {
  assert.match(host, /type Screen\s*=.*'gamewave'/);
  assert.match(host, /registeredScreens: readonly Screen\[\]/);
  assert.match(host, /\{ id: 'gamewave', icon: 'gamewave', label: 'GameWave' \}/);
  assert.match(host, /screen === 'gamewave' && <GameWaveFeature/);
});

test("starting a Mobile gaming LIVE automatically opens GameWave", () => {
  assert.match(host, /setScreen\(roomMode === 'mobile_gaming' \? 'gamewave' : 'live'\)/);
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
  assert.match(workspace, /TIKORA remains the owner of media, permissions, reconnects and ending the broadcast/);
});
