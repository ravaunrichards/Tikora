import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const runtime = readFileSync('src/device-compatibility.ts', 'utf8')
const styles = readFileSync('src/device-compatibility.css', 'utf8')
const main = readFileSync('src/main.tsx', 'utf8')
const docs = readFileSync('docs/DEVICE_COMPATIBILITY.md', 'utf8')

test('runtime profile reports browser-exposed device capabilities without requesting permission', () => {
  for (const capability of ['camera', 'microphone', 'getDisplayMedia', 'bluetooth', 'usb', 'nfc', 'geolocation', 'notifications', 'serviceWorker', 'webgl', 'gamepad']) {
    assert.ok(runtime.includes(capability), 'Missing capability: ' + capability)
  }
  assert.ok(runtime.includes('getTikoraDeviceProfile'))
  assert.ok(runtime.includes('initializeTikoraDeviceCompatibility'))
  assert.ok(!/safeMatchMedia\([^\n]*\)\.matches/.test(runtime), 'safeMatchMedia already returns a boolean.')
  assert.ok(!runtime.includes('getUserMedia('), 'Profile detection must not activate camera or microphone.')
  assert.ok(!runtime.includes('requestDevice('), 'Profile detection must not initiate Bluetooth/USB pairing.')
})

test('responsive foundation respects safe areas, dynamic viewport, touch and reduced motion', () => {
  for (const token of ['safe-area-inset-top', 'safe-area-inset-right', 'safe-area-inset-bottom', 'safe-area-inset-left', '100dvh', 'min-width: 0', 'prefers-reduced-motion', 'pointer: coarse']) {
    assert.ok(styles.includes(token), 'Missing responsive rule: ' + token)
  }
  assert.ok(!styles.includes('overflow-x: hidden'), 'Do not hide horizontal overflow defects globally.')
})

test('runtime compatibility initializer is loaded by the app entry point', () => {
  assert.ok(main.includes("import './device-compatibility.css'"))
  assert.ok(main.includes("import { initializeTikoraDeviceCompatibility } from './device-compatibility'"))
  assert.ok(main.includes('initializeTikoraDeviceCompatibility()'))
})

test('master standard distinguishes browser capability from verified model support', () => {
  assert.ok(docs.includes('exact model'))
  assert.ok(docs.includes('Physical-device coverage is reported separately from emulation.'))
  assert.ok(docs.includes('does not certify every model'))
})
