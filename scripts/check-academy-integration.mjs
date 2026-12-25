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
const config = readFileSync(academyRoot + '/tikora-academy-config.js', 'utf8');
assert.ok(config.includes('platformOrigin: window.location.origin'), 'Academy bridge must use the TIKORA same-origin host');
const auth = readFileSync(academyRoot + '/academy-auth.js', 'utf8');
assert.ok(auth.includes('if (!bridge.isEmbedded())'), 'Academy must reject standalone operation');
assert.ok(auth.includes('Separate Academy sign-in and standalone access are disabled.'), 'Standalone Academy must direct users back to TIKORA');
assert.ok(!auth.includes('window.open(config.platformOrigin'), 'Academy account actions must not open a separate TIKORA tab');
console.log('Academy integration checks passed: same-origin bundle, shared host session, no standalone mode.');
