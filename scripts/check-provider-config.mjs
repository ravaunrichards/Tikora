import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const env = readFileSync(new URL('../.env.example', import.meta.url), 'utf8')
const supabaseClient = readFileSync(new URL('../src/lib/supabase.ts', import.meta.url), 'utf8')
const paypal = readFileSync(new URL('../supabase/functions/_shared/paypal.ts', import.meta.url), 'utf8')
const providerConfig = readFileSync(new URL('../supabase/functions/_shared/provider-config.ts', import.meta.url), 'utf8')
const livekitToken = readFileSync(new URL('../supabase/functions/livekit-token/index.ts', import.meta.url), 'utf8')
const livekitParticipants = readFileSync(new URL('../supabase/functions/manage-live-participant/index.ts', import.meta.url), 'utf8')
const livekitHealth = readFileSync(new URL('../supabase/functions/tikora-provider-health/index.ts', import.meta.url), 'utf8')
const livekitCleanup = readFileSync(new URL('../supabase/functions/cleanup-stale-live-rooms/index.ts', import.meta.url), 'utf8')
const livekitRecording = readFileSync(new URL('../supabase/functions/livekit-recording/index.ts', import.meta.url), 'utf8')
const livekitWebhook = readFileSync(new URL('../supabase/functions/livekit-recording-webhook/index.ts', import.meta.url), 'utf8')
const livekitAdmin = readFileSync(new URL('../supabase/functions/livekit-admin-control/index.ts', import.meta.url), 'utf8')

assert.match(providerConfig, /export function isPlaceholderCredential\(/)
assert.ok(/^VITE_SUPABASE_URL=https:\/\/your-project-ref\.supabase\.co$/m.test(env), 'Environment example must match required safe template pattern 1.')
assert.ok(/^VITE_SUPABASE_PUBLISHABLE_KEY=replace-with-sb_publishable-key$/m.test(env), 'Environment example must match required safe template pattern 2.')
assert.match(supabaseClient, /VITE_SUPABASE_PUBLISHABLE_KEY \|\| import\.meta\.env\.VITE_SUPABASE_ANON_KEY/)
assert.match(paypal, /isPlaceholderCredential\(clientId\)/)
assert.match(paypal, /isPlaceholderCredential\(clientSecret\)/)
assert.match(paypal, /requireWebhook && isPlaceholderCredential\(webhookId\)/)
assert.match(livekitToken, /isPlaceholderCredential\(livekitApiKey\)/)
assert.match(livekitToken, /isPlaceholderCredential\(livekitApiSecret\)/)
for (const [name, source] of [
  ['participant management', livekitParticipants], ['provider health', livekitHealth],
  ['stale-room cleanup', livekitCleanup], ['recording', livekitRecording],
  ['recording webhook', livekitWebhook], ['admin control', livekitAdmin],
]) assert.match(source, /isPlaceholderCredential\(/, name + ' must reject placeholder credentials.')
assert.match(livekitHealth, /isPlaceholderCredential\(clientId\)/, 'provider health must not report placeholder PayPal client IDs as configured.')
assert.match(livekitHealth, /isPlaceholderCredential\(clientSecret\)/, 'provider health must not report placeholder PayPal secrets as configured.')
assert.match(livekitHealth, /isPlaceholderCredential\(webhookId\)/, 'provider health must not report placeholder PayPal webhook IDs as configured.')
assert.match(livekitAdmin, /!isPlaceholderCredential\(liveKitUrl\)/, 'LiveKit Admin Centre health must reject placeholder server URLs.')
assert.match(livekitAdmin, /isPlaceholderCredential\(url\)/, 'LiveKit Admin API actions must reject placeholder server URLs before connecting.')
assert.match(livekitAdmin, /!isPlaceholderCredential\(liveKitApiKey\)/, 'LiveKit Admin Centre health must reject placeholder API keys.')
assert.match(livekitAdmin, /!isPlaceholderCredential\(liveKitApiSecret\)/, 'LiveKit Admin Centre health must reject placeholder API secrets.')

assert.ok(/^PAYPAL_SANDBOX_CLIENT_ID=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 3.')
assert.ok(/^PAYPAL_SANDBOX_API_BASE=https:\/\/api-m\.sandbox\.paypal\.com$/m.test(env), 'Environment example must match required safe template pattern 4.')
assert.ok(/^PAYPAL_LIVE_CLIENT_ID=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 5.')
assert.ok(/^PAYPAL_LIVE_API_BASE=https:\/\/api-m\.paypal\.com$/m.test(env), 'Environment example must match required safe template pattern 6.')
assert.ok(/^PAYPAL_SANDBOX_CLIENT_SECRET=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 7.')
assert.ok(/^PAYPAL_LIVE_CLIENT_SECRET=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 8.')
assert.ok(/^LIVEKIT_URL=wss:\/\/your-livekit-host$/m.test(env), 'Environment example must match required safe template pattern 9.')
assert.ok(/^LIVEKIT_API_KEY=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 10.')
assert.ok(/^LIVEKIT_API_SECRET=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 11.')
assert.ok(!/^PAYPAL_(?:SANDBOX|LIVE)_CLIENT_ID=(?!replace-with-provider-secret-not-committed$).+$/m.test(env), 'PayPal client IDs must not contain committed credentials.')
assert.match(paypal, /https:\/\/api-m\.paypal\.com/)
assert.match(paypal, /https:\/\/api-m\.sandbox\.paypal\.com/)
assert.doesNotMatch(paypal, /https:\/\/paypal\.com/)

console.log('Verified separate PayPal sandbox/live API endpoints and safe example placeholders without account-specific credentials.')

// Browser clients use WSS; LiveKit server SDKs use HTTPS for RoomServiceClient.
assert.ok(/^VITE_LIVEKIT_URL=wss:\/\//m.test(env), 'Environment example must match required safe template pattern 12.')
assert.ok(/^LIVEKIT_URL=wss:\/\//m.test(env), 'Environment example must match required safe template pattern 13.')
assert.ok(/^LIVEKIT_API_KEY=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 14.')
assert.ok(/^LIVEKIT_API_SECRET=replace-with-provider-secret-not-committed$/m.test(env), 'Environment example must match required safe template pattern 15.')
assert.ok(!/^LIVEKIT_API_(?:KEY|SECRET)=(?!replace-with-provider-secret-not-committed$).+$/m.test(env), "LiveKit provider credentials must never be committed to .env.example.")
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
  if (name === 'participant management') {
    assert.match(source, /livekitHttpEndpoint = liveKitHttpUrl\(livekitUrl\)/,
      name + ' must validate and normalize its LiveKit URL before participant mutations.')
    assert.match(source, /new RoomServiceClient\(livekitHttpEndpoint,/,
      name + ' must pass the prevalidated HTTP(S) URL to RoomServiceClient.')
  } else {
    assert.match(source, /new RoomServiceClient\(liveKitHttpUrl\(/,
      name + ' must pass an HTTP(S) URL to RoomServiceClient.')
  }
}
assert.match(livekitToken, /new RoomServiceClient\(liveKitHttpUrl\(livekitUrlRaw\)/)
console.log('Verified LiveKit browser WSS URLs are normalized to HTTPS for server-side RoomServiceClient calls.')
