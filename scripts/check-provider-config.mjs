import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const env = readFileSync(new URL('../.env.example', import.meta.url), 'utf8')
const paypal = readFileSync(new URL('../supabase/functions/_shared/paypal.ts', import.meta.url), 'utf8')

assert.match(env, /^PAYPAL_CLIENT_ID=replace-with-your-paypal_client_id/m)
assert.match(env, /^PAYPAL_API_BASE=https:\/\/api-m\.sandbox\.paypal\.com$/m)
assert.doesNotMatch(env, /^PAYPAL_CLIENT_ID=BAA6MV/m)
assert.match(paypal, /https:\/\/api-m\.paypal\.com/)
assert.match(paypal, /https:\/\/api-m\.sandbox\.paypal\.com/)
assert.doesNotMatch(paypal, /https:\/\/paypal\.com/)

console.log('Verified the PayPal example uses a supported sandbox API endpoint and contains no account-specific client ID.')
