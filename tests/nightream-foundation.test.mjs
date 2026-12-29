import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const feature = readFileSync(new URL('../src/NightreamFeature.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/nightream.css', import.meta.url), 'utf8')

test('Nightream is registered as an immersive TIKORA feature', () => {
  assert.ok(app.includes("'nightream'"))
  assert.ok(app.includes('NightreamFeature'))
  assert.ok(app.includes('Nightream · 18+'))
  assert.ok(app.includes('sessionRequiredScreens'))
})

test('Nightream uses the central TIKORA session and does not create a second auth flow', () => {
  assert.ok(app.includes("renderFeatureSignInRequired('Nightream')"))
  assert.ok(app.includes('<NightreamFeature userId={session.user.id}'))
  assert.ok(!feature.includes('createClient('))
  assert.ok(!feature.includes('signIn('))
})

test('the authenticated TIKORA administrator bypasses the member age gate and receives a workspace', () => {
  assert.ok(feature.includes("if (isAdmin)"))
  assert.ok(feature.includes('OWNER SUPER ADMIN'))
  assert.ok(feature.includes('Administrator workspace'))
  assert.ok(feature.includes('nightream-admin-sidebar'))
  assert.ok(feature.includes('adminAreas.map'))
  assert.ok(app.includes('isAdmin={isAdmin}'))
  assert.ok(app.includes('tikora_admins'))
})

test('ordinary users never receive member access from a self-reported date of birth', () => {
  assert.ok(feature.includes('normalizeDateOfBirth(dateOfBirth)'))
  assert.ok(feature.includes("isAtLeast18(normalized) ? 'verification-required' : 'underage'"))
  assert.ok(feature.includes('PRELIMINARY DOB CHECK ONLY'))
  assert.ok(feature.includes('Member access remains locked'))
  assert.ok(feature.includes('trusted, jurisdiction-approved age-assurance provider'))
  assert.ok(!feature.includes("isAtLeast18(normalized) ? 'granted' : 'underage'"))
  assert.ok(feature.includes('18+ ACCESS ONLY'))
  assert.ok(feature.includes('18+ ACCESS ONLY'))
})

test('DOB is collected during signup and editable in account settings', () => {
  assert.ok(app.includes('auth-date-of-birth'))
  assert.ok(app.includes('date_of_birth'))
  assert.ok(app.includes('saveDateOfBirth'))
  assert.ok(app.includes('Date of birth (Month / Day / Year)'))
  assert.ok(app.includes('auth.updateUser({ data: { date_of_birth:'))
})

test('member services are not falsely represented as deployed', () => {
  assert.ok(feature.includes('The Nightream service API and data controls'))
  assert.ok(feature.includes('not yet been implemented or deployed'))
})

test('Nightream styling is responsive and respects reduced-motion preferences', () => {
  assert.ok(styles.includes('@media(max-width:850px)'))
  assert.ok(styles.includes('prefers-reduced-motion:reduce'))
})

test('ordinary member experience has a responsive access shell but exposes no gated content or actions', () => {
  assert.ok(feature.includes('nightream-member-shell'))
  assert.ok(feature.includes('nightream-member-access-status'))
  assert.ok(feature.includes('ACCESS LOCKED'))
  for (const section of ['Discover', 'Videos', 'LIVE', 'Creators', 'Connections', 'Learn', 'Library', 'Guides']) {
    assert.ok(feature.includes(section), `missing member shell section: ${section}`)
  }
  assert.ok(feature.includes('aria-disabled="true"'))
  assert.ok(feature.includes('No content or member records are exposed in this preview'))
  assert.ok(styles.includes('.nightream-member-shell'))
  assert.ok(styles.includes('@media(max-width:900px)'))
  assert.ok(styles.includes('@media(max-width:620px)'))
})
