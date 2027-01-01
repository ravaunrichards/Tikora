import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.tsx', 'utf8')
const registry = readFileSync('src/modules/registry.ts', 'utf8')
const feature = readFileSync('src/LeadBroadcastFeature.tsx', 'utf8')
const styles = readFileSync('src/lead-broadcast-feature.css', 'utf8')

test('Lead Broadcast is discoverable in Creator & Business navigation', () => {
  assert.match(app, /id: 'lead-broadcast',[^\n]*label: 'Lead Broadcast'/)
  assert.match(app, /title: 'Creator & Business',[^\n]*'lead-broadcast'/)
  assert.match(app, /screen === 'lead-broadcast'/)
})

test('Lead Broadcast is a registered, immersive, TIKORA-session-protected route', () => {
  assert.match(app, /type Screen = ScreenId/)
  assert.match(app, /registeredScreens: readonly Screen\[\] = registeredFeatureScreens/)
  assert.match(registry, /id: "creator"[\s\S]*?screens: \[[^\]]*"lead-broadcast"/)
  assert.match(app, /immersiveScreens:[\s\S]*?'lead-broadcast'/)
  assert.match(app, /sessionRequiredScreens = new Set<Screen>\([\s\S]*?'lead-broadcast'/)
  assert.match(app, /renderFeatureSignInRequired\('Lead Broadcast'\)/)
})

test('embedded workspace uses the deployed service and exact-origin session handoff', () => {
  assert.match(feature, /https:\/\/tikora-lead-broadcast\.onrender\.com/)
  assert.match(feature, /postMessage\([\s\S]*?TIKORA_LEAD_BROADCAST_AUTH/)
  assert.match(feature, /event\.origin !== LEAD_BROADCAST_ORIGIN/)
  assert.match(feature, /event\.source !== frameRef\.current\?\.contentWindow/)
  assert.match(feature, /TIKORA_LEAD_BROADCAST_SIGN_OUT/)
  assert.match(styles, /\.lead-broadcast-embed iframe/)
})
