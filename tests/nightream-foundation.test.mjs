import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const feature = readFileSync(new URL('../src/NightreamFeature.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/nightream.css', import.meta.url), 'utf8')

test('Nightream is registered as an immersive TIKORA feature', () => {
  assert.match(app, /'nightream'/)
  assert.match(app, /NightreamFeature/)
  assert.match(app, /Nightream · 18\+/)
  assert.match(app, /sessionRequiredScreens[^\n]*nightream/)
})

test('Nightream uses the central TIKORA session and does not create a second auth flow', () => {
  assert.match(app, /renderFeatureSignInRequired\('Nightream'\)/)
  assert.match(app, /<NightreamFeature userId=\{session\.user\.id\}/)
  assert.doesNotMatch(feature, /createClient\s*\(/)
  assert.doesNotMatch(feature, /signIn\s*\(/)
})

test('self-declared Yes never unlocks adult access', () => {
  assert.match(feature, /const chooseYes = \(\) => \{[\s\S]*?setGateStep\('verification-unavailable'\)/)
  assert.match(feature, /Selecting Yes is not proof of age/)
  assert.match(feature, /Your access has not been granted/)
  assert.match(feature, /Independent age assurance required/)
  assert.doesNotMatch(feature, /Verified adult creators/)
  assert.match(feature, /Nightream-specific profile and privacy controls are not yet available/)
  assert.doesNotMatch(feature, /Separate Nightream profile and privacy controls/)
  assert.match(feature, /No adult media, creator profiles, galleries, live rooms or social discovery are exposed/)
})

test('No exits the feature and the age-assurance blocker is visible', () => {
  assert.match(feature, /const chooseNo = \(\) => \{[\s\S]*?onClose\(\)/)
  assert.match(feature, /AGE ASSURANCE REQUIRED/)
  assert.match(feature, /trusted age-verification provider has not been configured/)
})

test('Nightream styling is responsive and respects reduced-motion preferences', () => {
  assert.match(styles, /@media\(max-width:640px\)/)
  assert.match(styles, /prefers-reduced-motion:reduce/)
})
