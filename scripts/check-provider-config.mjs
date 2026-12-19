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

const livekitToken = readFileSync(new URL('../supabase/functions/livekit-token/index.ts', import.meta.url), 'utf8')
const livekitParticipants = readFileSync(new URL('../supabase/functions/manage-live-participant/index.ts', import.meta.url), 'utf8')
const livekitHealth = readFileSync(new URL('../supabase/functions/tikora-provider-health/index.ts', import.meta.url), 'utf8')
const livekitCleanup = readFileSync(new URL('../supabase/functions/cleanup-stale-live-rooms/index.ts', import.meta.url), 'utf8')

// Browser clients use WSS; LiveKit server SDKs use HTTPS for RoomServiceClient.
assert.match(env, /^VITE_LIVEKIT_URL=wss:\/\//m)
for (const [name, source] of [
  ['token issuance', livekitToken],
  ['participant management', livekitParticipants],
  ['provider health', livekitHealth],
  ['stale-room cleanup', livekitCleanup],
]) {
  assert.match(source, /function liveKitHttpUrl\(value: string\)/, name + ' must normalize the server API URL.')
  assert.match(source, /endpoint\.protocol === 'wss:'\) endpoint\.protocol = 'https:'/,
    name + ' must convert secure WebSocket URLs to HTTPS for server SDK calls.')
  assert.match(source, /endpoint\.protocol !== 'https:' && endpoint\.hostname !== 'localhost'/,
    name + ' must reject insecure non-local server API endpoints.')
  assert.match(source, /new RoomServiceClient\(liveKitHttpUrl\(/,
    name + ' must pass an HTTP(S) URL to RoomServiceClient.')
}
assert.match(livekitToken, /new RoomServiceClient\(liveKitHttpUrl\(livekitUrlRaw\)/)
console.log('Verified LiveKit browser WSS URLs are normalized to HTTPS for all server-side RoomServiceClient calls.')
