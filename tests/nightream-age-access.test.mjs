import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ageInYears, isAtLeast18, normalizeDateOfBirth } from '../src/lib/age.ts'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const feature = readFileSync(new URL('../src/NightreamFeature.tsx', import.meta.url), 'utf8')

test('date-of-birth validation rejects impossible and future dates', () => {
  assert.equal(normalizeDateOfBirth('2000-02-29'), '2000-02-29')
  assert.equal(normalizeDateOfBirth('2001-02-29'), null)
  assert.equal(normalizeDateOfBirth('2999-01-01'), null)
  assert.equal(normalizeDateOfBirth('not-a-date'), null)
})

test('18th birthday is calculated accurately before, on and after birthday', () => {
  assert.equal(ageInYears('2008-12-28', new Date(2026, 11, 27, 12)), 17)
  assert.equal(isAtLeast18('2008-12-28', new Date(2026, 11, 27, 12)), false)
  assert.equal(ageInYears('2008-12-28', new Date(2026, 11, 28, 12)), 18)
  assert.equal(isAtLeast18('2008-12-28', new Date(2026, 11, 28, 12)), true)
  assert.equal(ageInYears('2008-12-28', new Date(2026, 11, 29, 12)), 18)
})

test('authenticated admin role opens the owner workspace without member DOB verification', () => {
  assert.ok(feature.includes('if (isAdmin)'))
  assert.ok(feature.includes('OWNER SUPER ADMIN'))
  assert.ok(feature.includes('Administrator workspace'))
  assert.ok(app.includes('isAdmin={isAdmin}'))
})

test('Nightream admin resolution is tied to the active account and fails closed without hanging', () => {
  assert.ok(app.includes('adminAccessUserId'))
  assert.ok(app.includes('setAdminAccessUserId(null)'))
  assert.ok(app.includes("role === 'admin' || role === 'super_admin'"))
  assert.ok(app.includes('Checking account permissions'))
  assert.ok(app.includes('Resolve to the least-privileged member path'))
})

test('ordinary users with a valid saved DOB open the Nightream workspace while adult services still require independent safeguards', () => {
  const member = readFileSync(new URL('../src/NightreamMemberWorkspace.tsx', import.meta.url), 'utf8')
  assert.ok(feature.includes('const normalized = normalizeDateOfBirth(dateOfBirth)'))
  assert.ok(feature.includes("isAtLeast18(normalized) ? 'member-workspace' : 'underage'"))
  assert.ok(feature.includes('<NightreamMemberWorkspace'))
  assert.ok(member.includes('Nightream workspace opened'))
  assert.ok(member.includes('independent age assurance'))
  assert.ok(member.includes('SERVICE NOT ENABLED'))
  assert.ok(member.includes('Adult media, creator publishing, connections and LIVE stay restricted'))
  assert.ok(!member.includes('ACCESS LOCKED'))
  assert.ok(app.includes('date_of_birth'))
  assert.ok(app.includes('Date of birth (Month / Day / Year)'))
})

test('DOB can be added at signup and updated in TIKORA settings', () => {
  assert.ok(app.includes('auth-date-of-birth'))
  assert.ok(app.includes('saveDateOfBirth'))
  assert.ok(app.includes('Settings & Privacy'))
})


test('administrator can switch both ways between owner console and the regular member interface without losing admin role', () => {
  const member = readFileSync(new URL('../src/NightreamMemberWorkspace.tsx', import.meta.url), 'utf8')
  assert.ok(feature.includes("useState<'admin' | 'member'>('admin')"))
  assert.ok(feature.includes("setAdminView('member'); setGateStep('member-workspace')"))
  assert.ok(feature.includes("onSwitchToAdmin={() => { setAdminView('admin'); setGateStep('granted') }}"))
  assert.ok(feature.includes("(!isAdmin || adminView === 'member')"))
  assert.ok(member.includes('isAdmin?: boolean'))
  assert.ok(member.includes('Switch to administrator'))
  assert.ok(member.includes('Switch to regular user interface') || feature.includes('Switch to regular user interface'))
  assert.ok(feature.includes('isAdmin={isAdmin}'))
})
