import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const app = read('src/App.tsx')
const workspaceAdapters = read('src/modules/external-workspaces/index.ts')
const moduleApp = read('modules/LenseWave/src/App.tsx')
const gitmodules = read('.gitmodules')
const packageJson = JSON.parse(read('package.json'))

test('LenseWave is pinned as a dedicated Git submodule', () => {
  assert.match(gitmodules, /\[submodule "modules\/LenseWave"\]/)
  assert.match(gitmodules, /path = modules\/LenseWave/)
  assert.match(gitmodules, /ravaunrichards\/LenseWave\.git/)
  assert.match(packageJson.scripts.prebuild, /modules\/LenseWave/)
})

test('LenseWave is registered, immersive and requires the TIKORA session', () => {
  assert.match(app, /'lensewave'/)
  assert.match(app, /const immersiveScreens[\s\S]*?'lensewave'/)
  assert.match(app, /const sessionRequiredScreens[\s\S]*?'lensewave'/)
  assert.match(app, /id: 'lensewave', icon: 'image', label: 'LenseWave'/)
})

test('TIKORA passes the canonical profile and close action to the shared module', () => {
  assert.match(app, /const LenseWaveFeature = lazy\(loadLenseWave\)/)
  assert.match(workspaceAdapters, /export const loadLenseWave = \(\) => import\('\.\.\.\/\.\.\.\/modules\/LenseWave\/src\/App'\)/)
  assert.match(app, /LenseWaveFeature embedded onClose=/)
  assert.match(app, /profile=\{\{ displayName: profileDisplayName, username: profileUsername, avatarUrl: profileAvatarUrl \|\| null \}\}/)
})

test('the embedded LenseWave app accepts TIKORA integration props', () => {
  assert.match(moduleApp, /embedded\?: boolean/)
  assert.match(moduleApp, /onClose\?: \(\) => void/)
  assert.match(moduleApp, /profile\?:/)
})

test('camera output composites the same look pipeline for recording and photo export', () => {
  assert.match(moduleApp, /canvas\.captureStream\(30\)/)
  assert.match(moduleApp, /context\.filter = liveFilter/)
  assert.match(moduleApp, /MediaRecorder/)
  assert.match(moduleApp, /getUserMedia\(\{ audio: true, video: false \}\)/)
})
