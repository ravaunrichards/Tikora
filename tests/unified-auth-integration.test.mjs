import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('embedded feature routes require the central TIKORA sign-in', async () => {
  const app = await read('../src/App.tsx');

  const sessionRequiredScreens = app.match(/const sessionRequiredScreens = new Set<Screen>\\(\\[([^\\]]+)\\]\\)/)?.[1] ?? '';
  for (const screen of ['meetwave', 'gamewave', 'streambay', 'academy', 'recharge', 'network', 'vision', 'money-movement', 'wallet', 'nightream', 'lead-broadcast']) {
    assert.ok(sessionRequiredScreens.includes("'" + screen + "'"), screen + ' must require the central TIKORA session');
  }
  assert.match(
    app,
    /if \(!authReady \|\| demoMode \|\| session \|\| !sessionRequiredScreens\.has\(screen\)\) return[\s\S]*?openAuth\('Sign in'\)/,
  );
  assert.match(app, /function renderFeatureSignInRequired\(featureName: string\)/);
  assert.match(app, /Sign in once to continue/);
  assert.match(app, /onClick=\{\(\) => openAuth\('Sign in'\)\}/);
  assert.match(app, /screen-fallback-navigation[\s\S]*?navigateBack[\s\S]*?setScreen\('home'\)[\s\S]*?setScreen\('more'\)/);
  assert.match(app, /\{authOpen && <div className="modal-backdrop auth-backdrop"/);

  for (const feature of ['MeetWave', 'GameWave', 'StreamBay', 'Tikora Academy', 'Lead Broadcast', 'Recharge', 'Tikora Network', 'TIKORA Vision', 'Money & Transfers', 'Tikora Wallet']) {
    assert.ok(
      app.includes(`renderFeatureSignInRequired('${feature}')`),
      `${feature} must use the shared sign-in gate while signed out`,
    );
  }
});


test('Tikora Network is a first-class full-page feature with mobile navigation', async () => {
  const app = await read('../src/App.tsx');
  const feature = await read('../src/TikoraNetworkFeature.tsx');
  const styles = await read('../src/tikora-network.css');
  const fullscreen = await read('../src/feature-fullscreen.css');

  assert.match(app, /id: 'network', icon: 'analytics', label: 'Tikora Network'/);
  assert.match(app, /tikora-feature-fullscreen-network/);
  assert.match(app, /<TikoraNetworkFeature session=\{session\} onClose=\{\(\) => setScreen\('home'\)\} \/>/);
  assert.match(feature, /type Props = \{ session: Session \| null; onClose: \(\) => void \}/);
  assert.match(feature, /Shared TIKORA session/);
  assert.ok(feature.includes("requestTikoraNetworkApi(session, '/v1/me'"));
  assert.ok(feature.includes("requestTikoraNetworkApi(session, '/v1/workspaces'"));
  assert.match(feature, /createGatewayPairing/);
  assert.match(feature, /v1\/workspaces\/'.*\/pairing/);
  assert.match(feature, /one-time gateway pairing code/i);
  assert.match(feature, /npm run pair/);
  assert.match(feature, /navigator\.clipboard\.writeText/);
  assert.ok(feature.includes("method: 'POST'"));
  assert.match(feature, /createNetworkWorkspace/);
  assert.match(feature, /Network workspaces/);
  assert.match(feature, /workspaceGateways/);
  assert.match(feature, /Ed25519 proof/);
  assert.match(feature, /TIKORA_NETWORK_CLOUD_SYNC=true/);
  assert.match(feature, /Registered gateways/);
  assert.doesNotMatch(feature, /Secure gateway enrollment is not enabled yet/);
  assert.ok(feature.includes("headers.set('authorization', 'Bearer ' + session.access_token)"));
  assert.ok(feature.includes("headers.set('apikey', publishableKey)"));
  assert.ok(feature.includes('payload?.user?.id !== session.user.id'));
  assert.match(feature, /Authenticated/);
  assert.match(feature, /TIKORA_NETWORK_SESSION_V1/);
  assert.match(feature, /event.origin !== STANDALONE_ORIGIN/);
  assert.match(feature, /event.source !== standaloneWindow.current/);
  assert.match(feature, /window.open\(STANDALONE_URL/);
  assert.match(feature, /mobileMenuOpen/);
  assert.match(feature, /aria-expanded=\{mobileMenuOpen\}/);
  assert.match(styles, /\.tn-sidebar\.mobile-open/);
  assert.match(fullscreen, /tikora-feature-fullscreen-network/);
});

test('TIKORA Vision is an authenticated full-page camera workspace', async () => {
  const app = await read('../src/App.tsx');
  const feature = await read('../src/TikoraVisionFeature.tsx');
  const styles = await read('../src/tikora-vision.css');
  const fullscreen = await read('../src/feature-fullscreen.css');

  assert.match(app, /id: 'vision', icon: 'camera', label: 'TIKORA Vision'/);
  assert.match(app, /screen === 'vision' && \(session \? <TikoraVisionFeature/);
  assert.match(app, /tikora-feature-fullscreen-vision/);
  assert.match(feature, /tikora_network_workspaces/);
  assert.match(feature, /tikora_vision_cameras/);
  assert.match(feature, /tikora_vision_sensors/);
  assert.match(feature, /tikora_vision_events/);
  assert.match(feature, /tikora_vision_recordings/);
  assert.match(feature, /tikora_vision_layouts/);
  assert.match(feature, /No authorised video stream/);
  assert.match(feature, /Camera media gateway not connected/);
  assert.match(feature, /disabled title=/);
  assert.match(styles, /@media\(max-width:560px\)/);
  assert.match(fullscreen, /tikora-feature-fullscreen-vision/);
});

test('Tikora Themes remains a public device-preview route without a forced sign-in modal', async () => {
  const app = await read('../src/App.tsx');
  const themes = await read('../src/TikoraThemesFeature.tsx');
  assert.match(app, /id: 'themes', icon: 'palette', label: 'Tikora Themes'/);
  assert.doesNotMatch(app, /const sessionRequiredScreens = new Set<Screen>\([^)]*'themes'/);
  assert.match(app, /screen === 'themes' && <TikoraThemesFeature session=\{session\}/);
  assert.match(themes, /DEVICE PREVIEW/);
  assert.match(themes, /Sign in to enable account-wide theme sync/);
});

test('GameWave embedded mode receives the active TIKORA session', async () => {
  const feature = await read('../src/TikoraGameWaveFeature.tsx');

  assert.match(feature, /GAMEWAVE_ORIGIN \+ '\/\?embedded=1'/);
  assert.match(feature, /accessToken,\s*supabaseUrl,\s*publishableKey/);
  assert.match(feature, /type: 'TIKORA_PROFILE_SYNC_V1'/);
  assert.match(feature, /frameRef\.current\.contentWindow\.postMessage/);
  assert.match(feature, /event\.origin !== GAMEWAVE_ORIGIN/);
  assert.match(feature, /event\.source !== frameRef\.current\?\.contentWindow/);
});

test('Academy embedded mode inherits the TIKORA host session', async () => {
  const feature = await read('../src/TikoraAcademyFeature.tsx');

  assert.match(feature, /const ACADEMY_URL = '\/academy\/'/);
  assert.match(feature, /type: 'TIKORA_ACADEMY_SESSION'/);
  assert.match(feature, /accessToken: active\.access_token/);
  assert.match(feature, /supabaseUrl: import\.meta\.env\.VITE_SUPABASE_URL/);
  assert.doesNotMatch(feature, /createClient|signInWithPassword|auth\.signUp/);
});

test('MeetWave and Recharge use the central TIKORA authenticated app context', async () => {
  const meetWave = await read('../src/MeetWave.tsx');
  const app = await read('../src/App.tsx');

  assert.match(meetWave, /import \{ supabase \} from '\.\/lib\/supabase'/);
  assert.doesNotMatch(meetWave, /signInWithPassword|auth\.signUp/);
  assert.match(app, /<MeetWave onClose=/);
  assert.match(app, /<WalletTopUp[\s\S]*?session=\{session\}/);
  assert.match(app, /onAuthRequired=\{\(\) => openAuth\('Sign in'\)\}/);
});

test('TIKORA retains one central sign-in and account-creation modal', async () => {
  const app = await read('../src/App.tsx');
  const auth = await read('../src/lib/supabase.ts');

  assert.match(app, /const \[authMode, setAuthMode\] = useState<'Sign in' \| 'Create account'>/);
  assert.match(app, /function openAuth\(mode: 'Sign in' \| 'Create account'/);
  assert.match(app, /Authentication uses Supabase Auth/);
  assert.match(auth, /export async function signInToTikoraAccount/);
  assert.match(auth, /export async function signUpTikoraAccount/);
  assert.match(auth, /persistSession: true/);
});


test('session transfer never revokes the refresh token copied into the persistent TIKORA account client', async () => {
  const auth = await read('../src/lib/supabase.ts');

  assert.match(auth, /const legacyStorageKey = `sb-\$\{projectRef\}-auth-token`/);
  assert.match(auth, /autoRefreshToken: false/);
  assert.match(auth, /function clearLocalAuthStorage\(storageKey: string\)/);
  assert.match(auth, /clearLocalAuthStorage\(pending\.storageKey\)/);
  assert.match(auth, /clearLocalAuthStorage\(legacyStorageKey\)/);
  assert.doesNotMatch(auth, /pending\.client\.auth\.signOut/);
  assert.doesNotMatch(auth, /legacyClient\.auth\.signOut\(\{ scope: 'local' \}\)/);
});


test('legacy and recovery session migrations clear only the old local token copy', async () => {
  const auth = await read('../src/lib/supabase.ts');

  assert.equal(
    (auth.match(/await legacyClient\.auth\.stopAutoRefresh\(\)\s*clearLocalAuthStorage\(legacyStorageKey\)/g) || []).length,
    2,
    'legacy startup migration and password recovery must both stop the old refresh loop and clear only local storage',
  );
  assert.doesNotMatch(
    auth,
    /legacyClient\.auth\.signOut\(/,
    'transferring an existing refresh token must never invoke remote sign-out',
  );
});


test('successful account changes do not remount the TIKORA root and reset navigation', async () => {
  const root = await read('../src/main.tsx');

  assert.match(root, /function TikoraAppRoot\(\)\s*\{[\s\S]*?return <App \/>/);
  assert.doesNotMatch(root, /<App key=\{accountRevision\} \/>/);
  assert.match(root, /window\.addEventListener\('tikora:account-changed', handleAccountChange\)/);
  assert.match(root, /return <App \/>/);
});


test('Tikora Network refresh reloads workspace and selected gateway registry data', async () => {
  const feature = await read('../src/TikoraNetworkFeature.tsx');
  assert.match(feature, /const refreshNetworkData = async \(\) =>/);
  assert.match(feature, /requestTikoraNetworkApi\(session, '\/v1\/workspaces'\)/);
  assert.match(feature, /'\/v1\/workspaces\/\' \+ nextWorkspaceId \+ '\/gateways'/);
  assert.match(feature, /disabled=\{refreshing \|\| workspaceLoading \|\| gatewayInventoryLoading\}/);
  assert.match(feature, /Workspace, gateway registry and host telemetry refreshed/);
  assert.match(feature, /\/telemetry\?limit=20/);
  assert.match(feature, /function NetworkTelemetryPanel/);
  assert.match(feature, /Latest host telemetry/);
  assert.match(feature, /not WAN speed or full LAN discovery/);
  assert.match(feature, /\/membership/);
  assert.match(feature, /workspaceRole === 'owner' \|\| workspaceRole === 'admin'/);
  assert.match(feature, /gatewayToRevokeId/);
  assert.match(feature, /Confirm revoke/);
  assert.match(feature, /\/revoke/);
  assert.match(feature, /gatewayRevokingId/);
  assert.doesNotMatch(feature, /Dashboard refreshed\. Live network telemetry requires a paired gateway agent/);
});
