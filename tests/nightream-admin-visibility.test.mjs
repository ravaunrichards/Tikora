import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const admin = readFileSync(new URL('../administrator-portal/src/UnifiedAdminPortal.tsx', import.meta.url), 'utf8')

test('Nightream is directly visible in the owner Administrator Centre', () => {
  assert.match(admin, /\['nightream','Nightream management'/)
  assert.match(admin, /tab==='nightream'/)
  assert.match(admin, /Nothing hidden · implementation and approval status/)
  assert.match(admin, /Current release decision: NO-GO/)
})

test('Nightream owner panel exposes each release blocker without falsely enabling adult access', () => {
  for (const status of ['NOT CONFIGURED','REQUIRED','NOT IMPLEMENTED','NOT APPROVED','NOT RUN','LOCKED']) assert.match(admin, new RegExp(status))
  assert.match(admin, /Adult access[\s\S]*?Disabled/)
  assert.match(admin, /No Nightream production migration or provider activation has been applied/)
})
