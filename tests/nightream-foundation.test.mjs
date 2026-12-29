import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const feature = readFileSync(new URL('../src/NightreamFeature.tsx', import.meta.url), 'utf8')
const member = readFileSync(new URL('../src/NightreamMemberWorkspace.tsx', import.meta.url), 'utf8')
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

test('ordinary users with a valid 18+ DOB enter the member workspace instead of remaining on an access gate', () => {
  assert.ok(feature.includes('normalizeDateOfBirth(dateOfBirth)'))
  assert.ok(feature.includes("isAtLeast18(normalized) ? 'member-workspace' : 'underage'"))
  assert.ok(feature.includes('<NightreamMemberWorkspace'))
  assert.ok(member.includes('Nightream workspace opened'))
  assert.ok(member.includes('aria-label="Nightream member workspace"'))
  assert.ok(member.includes('onClick={() => openArea(\'learn\')}'))
  assert.ok(member.includes('onClick={() => openArea(\'profile\')}'))
  assert.ok(member.includes('independent age assurance'))
  assert.ok(member.includes('SERVICE NOT ENABLED'))
  assert.ok(!member.includes('ACCESS LOCKED'))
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

test('member workspace navigation opens available areas and keeps sensitive services restricted', () => {
  for (const section of ['Discover', 'Videos', 'LIVE', 'Creators', 'Connections', 'Learn', 'Library', 'Guides', 'My account']) {
    assert.ok(member.includes(section), `missing member workspace section: ${section}`)
  }
  assert.ok(member.includes('aria-current={activeArea === item.id ? \'page\' : undefined}'))
  assert.ok(member.includes('Consent and personal boundaries'))
  assert.ok(member.includes('Protecting your digital privacy'))
  assert.ok(member.includes('Shared TIKORA session active'))
  assert.ok(styles.includes('.nightream-member-workspace'))
  assert.ok(styles.includes('@media(max-width:900px)'))
  assert.ok(styles.includes('@media(max-width:620px)'))
})


test('admin dual-interface switch is visible and reversible from both Nightream interfaces', () => {
  assert.ok(feature.includes('Switch to regular user interface'))
  assert.ok(feature.includes('onSwitchToAdmin={() => { setAdminView(\\'admin\\'); setGateStep(\\'granted\\') }}'))
  assert.ok(member.includes('Switch to administrator'))
  assert.ok(member.includes('isAdmin && onSwitchToAdmin'))
  assert.ok(styles.includes('.nightream-view-switch'))
})
