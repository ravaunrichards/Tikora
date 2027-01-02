import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const hub = readFileSync('src/SettingsDeviceHub.tsx', 'utf8')
const privacy = readFileSync('src/SettingsPrivacyCenter.tsx', 'utf8')
const styles = readFileSync('src/settings-privacy-center.css', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const platformModule = readFileSync('src/modules/platform/index.ts', 'utf8')
const bridge = readFileSync('src/lib/native-device-settings.ts', 'utf8')

test('Settings Device Hub lists the requested account, payments, mobile, battery and general settings', () => {
  for (const label of [
    'Personal information', 'Sign-in & security', 'Legacy contact', 'Payment methods and billing',
    'Shipping addresses and orders', 'iCloud storage', 'Family', 'Find my device',
    'Mobile data', 'Track data usage', 'Mobile data roaming', 'Network selection',
    'My number', 'Wi-Fi calling', 'Mobile data network and APN', 'Network provider services',
    'SIM PIN', 'Add eSIM', 'Battery usage and graphs', 'Battery health and charging',
    'Vision', 'Physical and motor', 'Hearing', 'Speech', 'Accessories', 'Composition',
    'Display and brightness', 'Fonts', 'Home screen and app library', 'Search', 'Focus',
    'Headphone safety', 'Face ID and passcode', 'Emergency SOS', 'Video calling', 'Files',
  ]) assert.ok(hub.includes(label), 'Missing Settings Hub entry: ' + label)
})

test('Settings Hub makes unsupported Apple cloud, family group and remote-find capabilities explicit', () => {
  assert.match(hub, /Native Apple iCloud\/CloudKit account linking still requires an Apple-native target and entitlement/)
  assert.match(hub, /TIKORA Cloud Files/)
  assert.match(hub, /Create a TIKORA Family group, invite members and manage guardian\/child membership/)
  assert.match(hub, /Register devices, optionally share a one-time location/)
  assert.match(hub, /iCloud\/CloudKit remains Apple-entitlement dependent/)
})

test('in-app accessibility preferences have real applied font, contrast and touch-target effects', () => {
  for (const key of ['fontScale', 'highContrast', 'largeTouchTargets']) assert.ok(privacy.includes(key))
  for (const selector of ['data-tikora-font-scale', 'data-tikora-high-contrast', 'data-tikora-large-touch-targets']) assert.ok(styles.includes(selector))
  assert.ok(privacy.includes("id: 'accessibility'"))
})

test('Settings Hub is wired into the existing settings screen and preserves existing account workflows', () => {
  assert.match(app, /from '\.\/modules\/platform'/)
  assert.match(platformModule, /export \{ default as SettingsDeviceHub \} from '\.\.\/\.\.\/SettingsDeviceHub'/)
  assert.ok(app.includes('<SettingsDeviceHub onNavigate={(target) => setScreen(target)} onNotify={notify} />'))
  assert.ok(app.includes('<AccountSwitcherPanel'))
  assert.ok(app.includes('<SettingsPrivacyCenter'))
  assert.ok(app.includes('<AccountSecurityCenter'))
})

test('device settings bridge exposes the expanded system handoffs and battery snapshot contract', () => {
  for (const surface of ['data_roaming', 'network_selection', 'my_number', 'wifi_calling', 'mobile_network', 'carrier_services', 'sim_pin', 'esim', 'battery_usage', 'headphone_safety', 'emergency_sos', 'captioning', 'home']) {
    assert.ok(bridge.includes("'" + surface + "'"), 'Missing device surface: ' + surface)
  }
  assert.ok(bridge.includes('getBatteryStatus'))
  assert.ok(bridge.includes('getTikoraBatterySnapshot'))
})

test('system-owned options have an honest non-Android fallback and do not route unsupported controls to Connections', () => {
  assert.match(hub, /TIKORA native system-settings handoffs are currently available on Android only/)
  assert.doesNotMatch(hub, /onNavigate\('connections'\)/)
  assert.match(hub, /surface: 'home'/)
  assert.match(hub, /surface: 'mobile_network'/)
  assert.match(hub, /select Battery/)
})
