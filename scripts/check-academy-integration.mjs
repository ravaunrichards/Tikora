import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const feature = readFileSync('src/TikoraAcademyFeature.tsx', 'utf8');
const academyRoot = 'public/academy';
assert.ok(feature.includes("const ACADEMY_URL = '/academy/'"), 'TIKORA must load Academy from its own same-origin route');
assert.ok(!feature.includes('tikora-academy.onrender.com'), 'TIKORA must not depend on the standalone Academy host');
for (const file of ['index.html', 'app.js', 'academy-auth.js', 'tikora-platform-bridge.js', 'tikora-academy-config.js', 'service-worker.js']) {
  assert.ok(existsSync(academyRoot + '/' + file), 'Bundled Academy asset is missing: ' + file);
}
assert.ok(existsSync(academyRoot + '/courses/course-registry.json'), 'Academy course registry must be bundled with TIKORA');
const navigation = readFileSync(academyRoot + '/academy-dashboard-nav.js', 'utf8');
assert.ok(navigation.includes("group(nav,'Tools & Studio','resources','ta-nav-group-tools-studio',[lifeTools,lab3d])"), 'Bundled Academy must place Life & Tools and 3D Lab in Tools & Studio');
assert.ok(navigation.includes("group(nav,'Resources','resources','ta-nav-group-resources',[resources])"), 'Bundled Academy Resources must not contain Life & Tools');
const academyHtml = readFileSync(academyRoot + '/index.html', 'utf8');
assert.ok(academyHtml.includes('data-page="lab3d"'), 'Bundled Academy must expose the 3D Lab route');
const lab = readFileSync(academyRoot + '/chcn-3d-lab.js', 'utf8');
assert.ok(lab.includes("function ensurePageContainer()"), 'Bundled Academy 3D Lab must create its page container');
const config = readFileSync(academyRoot + '/tikora-academy-config.js', 'utf8');
assert.ok(config.includes('platformOrigin: window.location.origin'), 'Academy bridge must use the TIKORA same-origin host');
const auth = readFileSync(academyRoot + '/academy-auth.js', 'utf8');
assert.ok(auth.includes('if (bridge.isEmbedded())'), 'Embedded Academy must inherit the active TIKORA host session');
assert.ok(auth.includes('if (!config.supabaseUrl || !config.supabasePublishableKey)'), 'Standalone Academy must require the configured shared TIKORA Supabase project');
assert.ok(auth.includes('client.auth.signInWithPassword'), 'Standalone Academy sign-in must use shared TIKORA Supabase Auth');
assert.ok(auth.includes('client.auth.signUp'), 'Standalone Academy registration must create a shared TIKORA identity');
assert.ok(auth.includes('client.auth.resetPasswordForEmail'), 'Standalone Academy password recovery must use shared TIKORA Auth');
assert.ok(auth.includes('bridge.setStandaloneSession(session)'), 'Standalone Auth sessions must be passed to the Academy identity bridge');
assert.ok(auth.includes('bridge.setStandaloneSession(restored.data?.session || null)'), 'Standalone Academy must restore the existing shared TIKORA session');
assert.ok(!auth.includes('Separate Academy sign-in and standalone access are disabled.'), 'Standalone Academy must not be blocked from using shared TIKORA Auth');
assert.ok(!auth.includes('window.open(config.platformOrigin'), 'Academy account actions must not open a duplicate TIKORA tab');
console.log('Academy integration checks passed: same-origin embedded host session and standalone shared TIKORA Supabase Auth.');
