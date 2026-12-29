import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const age = await readFile(new URL('../supabase/functions/nightstream-age-assurance/index.ts', import.meta.url), 'utf8')
const migration = await readFile(new URL('../supabase/migrations/247_Nightstream_Age_Assurance_Provider_Events.sql', import.meta.url), 'utf8')
const access = await readFile(new URL('../supabase/functions/nightstream-access/index.ts', import.meta.url), 'utf8')

test('Nightstream age assurance uses server-side Yoti credentials and document verification at 18', () => {
  assert.match(age, /YOTI_AGE_API_KEY/)
  assert.match(age, /YOTI_AGE_SDK_ID/)
  assert.match(age, /doc_scan: \{ allowed: true, threshold: 18, authenticity: 'AUTO', level: 'PASSIVE'/)
  assert.match(age, /https:\/\/age\.yoti\.com\/api\/v1\/sessions/)
  assert.doesNotMatch(age, /Deno\.env\.get\('VITE_/)
})

test('Yoti notifications are RSA-PSS signed, replay-protected and linked to a stored provider session', () => {
  assert.match(age, /RSA-PSS/)
  assert.match(age, /verifyYotiNotification/)
  assert.match(age, /let signatureValid = false/)
  assert.match(age, /const ageVerified = providerPass && policyApproved/)
  assert.match(age, /session_key/)
  assert.match(age, /provider_reference/)
  assert.match(age, /provider_event_sequence/)
  assert.match(age, /sequence <= Number\(current\.provider_event_sequence/)
  assert.match(migration, /provider_event_sequence integer not null default 0/)
  assert.match(migration, /provider_event_id uuid/)
})

test('age verification remains locked without explicit jurisdiction policy approval', () => {
  assert.match(age, /NIGHTSTREAM_JURISDICTION_POLICY_APPROVED/)
  assert.match(age, /NIGHTSTREAM_ALLOWED_JURISDICTIONS/)
  assert.match(age, /const livenessPassed = body.check_type === 'PASSIVE'/)
  assert.match(age, /result.doc_scan.threshold === 18/)
  assert.match(age, /body.notification_url !== expectedNotificationUrl/)
  assert.match(age, /const verified = providerPass && policyApproved/)
  assert.match(access, /jurisdiction_allowed===true/)
})

test('administrator bypass is tied to the existing TIKORA super_admin role', () => {
  assert.match(age, /from\('tikora_admins'\)/)
  assert.match(age, /eq\('role', 'super_admin'\)/)
  assert.match(age, /if \(owner\) return json\(\{ allowed: true, administrator: true/)
})

test('superseded Yoti sessions cannot return a verified result after a newer session replaces them',()=>{assert.match(age,/A newer age-assurance session replaced this result/);assert.match(age,/if \(!updated\) return json\(\{ allowed: false, status: 'superseded'/)})

test('owner administrator bypass is evaluated before Yoti provider configuration',()=>{assert.ok(age.indexOf('if (owner) return json')<age.indexOf("const apiKey = Deno.env.get('YOTI_AGE_API_KEY')"))})
