import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const iconSource = readFileSync('src/TikoraIcon3D.tsx', 'utf8')
const iconStyles = readFileSync('src/tikora-icon-3d.css', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const gameWaveDock = readFileSync('src/GameWaveDock.tsx', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))

assert.ok(iconSource.includes('export const TIKORA_ICON_LIBRARY'), 'The existing TIKORA icon library must remain the source of truth.')
assert.ok(iconSource.includes('export function TikoraIcon3D'), 'The shared 3D icon renderer must remain available.')
assert.ok(iconSource.includes('linearGradient') && iconSource.includes('feGaussianBlur'), 'The established 3D gradients and depth treatment must be preserved.')
assert.ok(iconStyles.includes('.tikora-3d-icon'), 'The shared 3D icon stylesheet must remain present.')
assert.ok(app.includes("from './TikoraIcon3D'"), 'The main TIKORA app must use the shared icon system.')

assert.ok(gameWaveDock.includes("import { TikoraIcon3D } from './TikoraIcon3D'"), 'GameWave controls must consume the shared TIKORA icon renderer.')
for (const name of ['gaming', 'microphone', 'camera', 'share', 'chat', 'more', 'friends']) {
  assert.ok(gameWaveDock.includes('<TikoraIcon3D name="' + name + '"'), 'GameWave is missing the shared 3D icon: ' + name)
}
assert.ok(!/[🎮♫◉▤▦♙]/u.test(gameWaveDock), 'GameWave controls must not regress to emoji or Unicode substitute icons.')
assert.equal(packageJson.scripts?.['check:3d-icons'], 'node scripts/check-3d-icon-consistency.mjs', 'The shared icon regression check must be registered.')

console.log('Verified: the existing TIKORA 3D icon system remains authoritative and GameWave controls use its shared icon renderer.')
