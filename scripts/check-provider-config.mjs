import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const env = read('../.env.example')
const envReference = read('../.env.environment')
const supabaseClient = read('../src/lib/supabase.ts')
const providerConfig = read('../supabase/functions/_shared/provider-config.ts')
const paypal = read('../supabase/functions/_shared/paypal.ts')
const livekitToken = read('../supabase/functions/livekit-token/index.ts')
const livekitParticipants = read('../supabase/functions/manage-live-participant/index.ts')
const livekitHealth = read('../supabase/functions/tikora-provider-health/index.ts')
const livekitCleanup = read('../supabase/functions/cleanup-stale-live-rooms/index.ts')
const livekitRecording = read('../supabase/functions/livekit-recording/index.ts')
const livekitWebhook = read('../supabase/functions/livekit-recording-webhook/index.ts')
const livekitAdmin = read('../supabase/functions/livekit-admin-control/index.ts')

assert.match(providerConfig, /export function isPlaceholderCredential\(/)
assert.match(supabaseClient, /VITE_SUPABASE_PUBLISHABLE_KEY/)
assert.match(env, /^VITE_SUPABASE_PUBLISHABLE_KEY=replace-with-sb_publishable-key$/m)
assert.match(envReference, /^VITE_SUPABASE_PUBLISHABLE_KEY=replace-with-sb_publishable-key$/m)
assert.match(envReference, /^SUPABASE_SERVICE_ROLE_KEY=PROVIDED_BY_SUPABASE_EDGE_RUNTIME$/m)
assert.match(envReference, /^TIKORA_SHARED_SERVICE_TOKEN=replace-with-secret-manager-value-not-committed$/m)

for (const name of [
  'SUPABASE_ANON_KEY', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET',
  'PAYPAL_SANDBOX_CLIENT_ID', 'PAYPAL_SANDBOX_CLIENT_SECRET', 'PAYPAL_SANDBOX_WEBHOOK_ID',
  'PAYPAL_LIVE_CLIENT_ID', 'PAYPAL_LIVE_CLIENT_SECRET', 'PAYPAL_LIVE_WEBHOOK_ID',
]) {
  assert.match(envReference, new RegExp('^' + name + '=replace-with-provider-secret-not-committed$', 'm'),
    name + ' must remain a placeholder in the committed environment reference.')
}
assert.match(envReference, /^VITE_SUPABASE_ANON_KEY=replace-with-public-supabase-anon-key$/m)
assert.match(envReference, /^VITE_LIVEKIT_URL=wss:\/\/your-livekit-host$/m)
assert.match(envReference, /^PAYPAL_SANDBOX_API_BASE=https:\/\/api-m\.sandbox\.paypal\.com$/m)
assert.match(envReference, /^PAYPAL_LIVE_API_BASE=https:\/\/api-m\.paypal\.com$/m)

assert.match(env, /^VITE_SUPABASE_PUBLISHABLE_KEY=replace-with-sb_publishable-key$/m)
assert.match(env, /^LIVEKIT_URL=wss:\/\/your-livekit-host$/m)
assert.match(env, /^LIVEKIT_API_KEY=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^LIVEKIT_API_SECRET=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_SANDBOX_CLIENT_ID=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_SANDBOX_CLIENT_SECRET=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_LIVE_CLIENT_ID=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_LIVE_CLIENT_SECRET=replace-with-provider-secret-not-committed$/m)
assert.match(env, /^PAYPAL_SANDBOX_API_BASE=https:\/\/api-m\.sandbox\.paypal\.com$/m)
assert.match(env, /^PAYPAL_LIVE_API_BASE=https:\/\/api-m\.paypal\.com$/m)
assert.doesNotMatch(env, /^LIVEKIT_API_(?:KEY|SECRET)=(?!replace-with-provider-secret-not-committed$).+$/m)

assert.match(paypal, /isPlaceholderCredential\(clientId\)/)
assert.match(paypal, /isPlaceholderCredential\(clientSecret\)/)
assert.match(livekitToken, /isPlaceholderCredential\(livekitApiKey\)/)
assert.match(livekitToken, /isPlaceholderCredential\(livekitApiSecret\)/)
for (const [name, source] of [
  ['participant management', livekitParticipants], ['provider health', livekitHealth],
  ['stale-room cleanup', livekitCleanup], ['recording', livekitRecording],
  ['recording webhook', livekitWebhook], ['admin control', livekitAdmin],
]) assert.match(source, /isPlaceholderCredential\(/, name + ' must reject placeholder credentials.')

console.log('Provider configuration examples contain placeholders only; runtime guards reject placeholder credentials.')
