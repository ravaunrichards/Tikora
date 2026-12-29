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

test('Nightream owner panel distinguishes owner bypass, member DOB check and undeployed services', () => {
  for (const status of ['NOT CONFIGURED','REQUIRED','NOT IMPLEMENTED','NOT APPROVED','NOT RUN']) assert.match(admin, new RegExp(status))
  assert.match(admin, /authenticated owner administrator bypasses the member age gate/)
  assert.match(admin, /valid date of birth showing 18\+/)
  assert.match(admin, /self-reported DOB eligibility check/)
  assert.match(admin, /Creator, media and LIVE services are not deployed/)
})
