import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const feature = readFileSync(new URL('../src/NightreamFeature.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/nightream.css', import.meta.url), 'utf8')

test('Nightream is registered as an immersive TIKORA feature', () => {
  assert.match(app, /'nightream'/)
  assert.match(app, /NightreamFeature/)
  assert.match(app, /Nightream · 18\\+/)
  assert.match(app, /sessionRequiredScreens[^\\n]*nightream/)
})

test('Nightream uses the central TIKORA session and does not create a second auth flow', () => {
  assert.match(app, /renderFeatureSignInRequired\\('Nightream'\\)/)
  assert.match(app, /<NightreamFeature userId=\\{session\\.user\\.id\\}/)
  assert.doesNotMatch(feature, /createClient\\s*\\(/)
  assert.doesNotMatch(feature, /signIn\\s*\\(/)
})

test('the authenticated TIKORA administrator bypasses the member age gate and receives a workspace', () => {
  assert.match(feature, /if \\(isAdmin\\) \\{\\s*setGateStep\\('granted'\\)/)
  assert.match(feature, /OWNER SUPER ADMIN/)
  assert.match(feature, /Administrator workspace/)
  assert.match(feature, /nightream-admin-sidebar/)
  assert.match(feature, /adminAreas\\.map/)
  assert.match(app, /isAdmin=\\{isAdmin\\}/)
  assert.match(app, /tikora_admins/)
})

test('ordinary users must have a valid 18+ date of birth and confirm Yes', () => {
  assert.match(feature, /normalizeDateOfBirth\\(dateOfBirth\\)/)
  assert.match(feature, /isAtLeast18\\(normalized\\) \\? 'granted' : 'underage'/)
  assert.match(feature, /18\\+ ACCOUNT ELIGIBILITY/)
  assert.match(feature, /18\\+ ACCESS ONLY/)
})

test('DOB is collected during signup and editable in account settings', () => {
  assert.match(app, /auth-date-of-birth/)
  assert.match(app, /date_of_birth/)
  assert.match(app, /saveDateOfBirth/)
  assert.match(app, /Date of birth \\(Month \\/ Day \\/ Year\\)/)
  assert.match(app, /auth\\.updateUser\\(\\{ data: \\{ date_of_birth:/)
})

test('No exits the feature and member services are not falsely represented as deployed', () => {
  assert.match(feature, /const chooseNo = \\(\\) => \\{\\s*setGateStep\\('denied'\\)\\s*onClose\\(\\)/)
  assert.match(feature, /The Nightream service API and data controls/)
  assert.match(feature, /not yet been implemented or deployed/)
})

test('Nightream styling is responsive and respects reduced-motion preferences', () => {
  assert.match(styles, /@media\\(max-width:850px\\)/)
  assert.match(styles, /prefers-reduced-motion:reduce/)
})
