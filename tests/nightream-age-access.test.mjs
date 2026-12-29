import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ageInYears, isAtLeast18, normalizeDateOfBirth } from '../src/lib/age.ts'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const feature = readFileSync(new URL('../src/NightreamFeature.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/nightream.css', import.meta.url), 'utf8')

test('date-of-birth validation rejects impossible and future dates', () => {
  assert.equal(normalizeDateOfBirth('2000-02-29'), '2000-02-29')
  assert.equal(normalizeDateOfBirth('2001-02-29'), null)
  assert.equal(normalizeDateOfBirth('2999-01-01'), null)
  assert.equal(normalizeDateOfBirth('not-a-date'), null)
})

test('18th birthday is calculated accurately around the birthday boundary', () => {
  const beforeBirthday = new Date('2026-12-27T12:00:00Z')
  const onBirthday = new Date('2026-12-28T12:00:00Z')
  assert.equal(ageInYears('2008-12-28', beforeBirthday), 17)
  assert.equal(isAtLeast18('2008-12-28', beforeBirthday), false)
  assert.equal(ageInYears('2008-12-28', onBirthday), 18)
  assert.equal(isAtLeast18('2008-12-28', onBirthday), true)
})

test('Nightream grants the authenticated admin role without member age verification', () => {
  assert.match(feature, /if \(isAdmin\) \{[\s\S]*?setGateStep\('granted'\)/)
  assert.match(feature, /OWNER ADMINISTRATOR ACCESS/)
  assert.match(app, /isAdmin=\{isAdmin\}/)
})

test('ordinary users need a valid saved DOB and explicit 18+ confirmation', () => {
  assert.match(feature, /const normalized = normalizeDateOfBirth\(dateOfBirth\)/)
  assert.match(feature, /isAtLeast18\(normalized\) \? 'granted' : 'underage'/)
  assert.match(feature, /self-reported date is not independent identity verification/)
  assert.match(app, /date_of_birth/)
  assert.match(app, /Date of birth \(Month \/ Day \/ Year\)/)
})

test('DOB can be added at signup and updated in TIKORA settings', () => {
  assert.match(app, /auth-date-of-birth/)
  assert.match(app, /saveDateOfBirth/)
  assert.match(app, /Settings & Privacy/)
})

test('Nightream styling remains responsive and respects reduced motion', () => {
  assert.match(styles, /@media\(max-width:640px\)/)
  assert.match(styles, /prefers-reduced-motion:reduce/)
})
