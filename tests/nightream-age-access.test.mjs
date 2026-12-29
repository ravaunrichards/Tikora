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

test('ordinary users need a valid saved DOB but still require independent age assurance', () => {
  assert.ok(feature.includes('const normalized = normalizeDateOfBirth(dateOfBirth)'))
  assert.ok(feature.includes("isAtLeast18(normalized) ? 'verification-required' : 'underage'"))
  assert.ok(feature.includes('PRELIMINARY DOB CHECK ONLY'))
  assert.ok(feature.includes('Member access remains locked'))
  assert.ok(feature.includes('trusted, jurisdiction-approved age-assurance provider'))
  assert.ok(!feature.includes("isAtLeast18(normalized) ? 'granted' : 'underage'"))
  assert.ok(app.includes('date_of_birth'))
  assert.ok(app.includes('Date of birth (Month / Day / Year)'))
})

test('DOB can be added at signup and updated in TIKORA settings', () => {
  assert.ok(app.includes('auth-date-of-birth'))
  assert.ok(app.includes('saveDateOfBirth'))
  assert.ok(app.includes('Settings & Privacy'))
})
