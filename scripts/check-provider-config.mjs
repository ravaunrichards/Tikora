import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const env = readFileSync(new URL('../.env.example', import.meta.url), 'utf8')
const supabaseClient = readFileSync(new URL('../src/lib/supabase.ts', import.meta.url), 'utf8')
const paypal = readFileSync(new URL('../supabase/functions/_shared/paypal.ts', import.meta.url), 'utf8')
const providerConfig = readFileSync(new URL('../supabase/functions/_shared/provider-config.ts', import.meta.url), 'utf8')
const livekitToken = readFileSync(new URL('../supabase/functions/livekit-token/index.ts', import.meta.url), 'utf8')
const livekitShared = readFileSync(new URL('../supabase/functions/_shared/livekit.ts', import.meta.url), 'utf8')
const meetwave = readFileSync(new URL('../supabase/functions/meetwave-api/index.ts', import.meta.url), 'utf8')
const livekitParticipants = readFileSync(new URL('../supabase/functions/manage-live-participant/index.ts', import.meta.url), 'utf8')
const livekitHealth = readFileSync(new URL('../supabase/functions/tikora-provider-health/index.ts', import.meta.url), 'utf8')
const livekitCleanup = readFileSync(new URL('../supabase/functions/cleanup-stale-live-rooms/index.ts', import.meta.url), 'utf8')
const livekitRecording = readFileSync(new URL('../supabase/functions/livekit-recording/index.ts', import.meta.url), 'utf8')
const livekitWebhook = readFileSync(new URL('../supabase/functions/livekit-recording-webhook/index.ts', import.meta.url), 'utf8')
const livekitAdmin = readFileSync(new URL('../supabase/functions/livekit-admin-control/index.ts', import.meta.url), 'utf8')
const providerDiagnostics = readFileSync(new URL('../supabase/functions/provider-diagnostics/index.ts', import.meta.url), 'utf8')

assert.match(providerConfig, /export function isPlaceholderCredential\(/)
assert.match(providerDiagnostics, /(SERVICE_ROLE|SERVICE_API_KEY|JWT_SIGNING|MANAGEMENT_API_TOKEN)/, 'Static-site inventory must flag privileged service credentials and signing tokens.')
assert.match(providerDiagnostics, /const value = combined\.get\(key\) \?\? ''/, 'Static-site credential warnings must inspect the server-side value state.')
assert.match(providerDiagnostics, /value\.length > 0/, 'Empty secret-shaped variables must not be treated as exposed credentials.')
// Service-role selector is an authorization label, not a credential. Scan
// actual secret-bearing names while explicitly excluding that non-secret field.
const credentialExampleLines = env.split(String.fromCharCode(10)).filter((line) =>
  /^(?:[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|SERVICE_ROLE|API_KEY|CLIENT_SECRET|WEBHOOK_ID|PUBLISHABLE_KEY|ANON_KEY))=/.test(line)
  && !/^TIKORA_API_GATEWAY_SERVICE_ROLE=/.test(line),
)
assert.ok(credentialExampleLines.length > 0, 'Expected credential-bearing example variables to be present.')
for (const line of credentialExampleLines) {
  assert.match(line, /^[A-Z0-9_]+=replace-with-[a-z0-9_-]+$/, 'Credential-bearing .env.example values must be placeholders: ' + line.split('=')[0])
}

assert.match(env, /^VITE_SUPABASE_URL=https:\/\/your-project-ref\.supabase\.co$/m)
assert.match(env, /^VITE_SUPABASE_PUBLISHABLE_KEY=replace-with-sb_publishable-key$/m)
assert.match(supabaseClient, /VITE_SUPABASE_PUBLISHABLE_KEY \|\| import\.meta\.env\.VITE_SUPABASE_ANON_KEY/)
assert.match(paypal, /isPlaceholderCredential\(clientId\)/)
assert.match(paypal, /isPlaceholderCredential\(clientSecret\)/)
assert.match(paypal, /requireWebhook && isPlaceholderCredential\(webhookId\)/)
assert.match(livekitShared, /isPlaceholderCredential\(apiKey\)/)
assert.match(livekitShared, /isPlaceholderCredential\(apiSecret\)/)
assert.match(livekitToken, /getLiveKitProviderConfig\(\)/)
assert.match(livekitToken, /createLiveKitRoomService\(liveKitConfig\)/)
assert.match(meetwave, /getLiveKitProviderConfig\(\)/)
assert.match(meetwave, /createLiveKitRoomService\(config\)/)
assert.match(meetwave, /from '\.\.\/\_shared\/livekit\.ts'/)
assert.match(livekitToken, /from '\.\.\/\_shared\/livekit\.ts'/)
assert.doesNotMatch(livekitToken, /function liveKitHttpUrl\(/, 'LIVE token service must use shared URL normalization.')
assert.doesNotMatch(meetwave, /function normalizeHttpUrl\(/, 'MeetWave must use shared URL normalization.')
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

assert.match(env, /^PAYPAL_SANDBOX_CLIENT_ID=replace-with-provider-secret-not-committed$/m)
assert.doesNotMatch(env, /^PAYPAL_(?:SANDBOX|LIVE)_API_BASE=/m, 'PayPal API_BASE overrides must not appear in environment templates.')
// Provider endpoint selection must remain pinned in server code, never sourced
// from environment variables. Older base-branch templates may still contain
// inert API_BASE examples during a PR merge; these must not affect traffic.
assert.doesNotMatch(paypal, /Deno[.]env[.]get[(][^)]*API_BASE/, 'PayPal API hosts must never be configurable through environment variables.')
assert.ok(paypal.includes("const expectedApiBase = environment === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';"))
assert.ok(paypal.includes("const apiBase = expectedApiBase;"))
assert.doesNotMatch(paypal, /(process[.]env[.][A-Z_]*API_BASE|Deno[.]env[.]get[(]['"]PAYPAL_(?:SANDBOX|LIVE)_API_BASE)/)
assert.match(env, /^PAYPAL_LIVE_CLIENT_ID=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_SANDBOX_CLIENT_SECRET=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_LIVE_CLIENT_SECRET=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^LIVEKIT_URL=wss:\/\/your-livekit-host$/m)
assert.match(env, /^LIVEKIT_API_KEY=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^LIVEKIT_API_SECRET=replace-with-provider-secret-not-committed$/m)
assert.doesNotMatch(env, /^PAYPAL_(?:SANDBOX|LIVE)_CLIENT_ID=(?!replace-with-provider-secret-not-committed$).+$/m)
assert.match(paypal, /https:\/\/api-m\.paypal\.com/)
assert.match(paypal, /https:\/\/api-m\.sandbox\.paypal\.com/)
assert.doesNotMatch(paypal, /https:\/\/paypal\.com/)

console.log('Verified separate PayPal sandbox/live API endpoints and safe example placeholders without account-specific credentials.')

// Browser clients use WSS; LiveKit server SDKs use HTTPS for RoomServiceClient.
assert.match(env, /^VITE_LIVEKIT_URL=wss:\/\//m)
assert.match(env, /^LIVEKIT_URL=wss:\/\//m)
assert.match(env, /^LIVEKIT_API_KEY=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^LIVEKIT_API_SECRET=replace-with-provider-secret-not-committed$/m)
assert.doesNotMatch(env, /^LIVEKIT_API_(?:KEY|SECRET)=(?!replace-with-provider-secret-not-committed$).+$/m,
  'LiveKit provider credentials must never be committed to .env.example.')
for (const [name, source] of [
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
assert.match(livekitShared, /new RoomServiceClient\(config\.httpUrl, config\.apiKey, config\.apiSecret\)/)
assert.match(livekitShared, /export function liveKitHttpUrl\(value: string\)/)
assert.match(livekitShared, /export function liveKitWebSocketUrl\(value: string\)/)
assert.match(livekitShared, /export function getLiveKitProviderConfig\(\)/)
assert.match(livekitShared, /LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET/)
console.log('Verified LIVE and MeetWave use one canonical LiveKit provider configuration and isolated room-service clients.')
console.log('Verified LiveKit browser WSS URLs are normalized to HTTPS for server-side RoomServiceClient calls.')
