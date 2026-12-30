import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const functionsRoot = join(process.cwd(), 'supabase/functions')
const workflowPath = join(process.cwd(), '.github/workflows/ci.yml')
const configPath = join(process.cwd(), 'supabase/config.toml')
const workflow = readFileSync(workflowPath, 'utf8')
const config = readFileSync(configPath, 'utf8')
const deployManifest = JSON.parse(readFileSync(join(functionsRoot, 'deploy-manifest.json'), 'utf8'))
const functionDirectories = readdirSync(functionsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== '_shared')
  .map((entry) => entry.name)
  .sort()

const missing = functionDirectories
  .map((name) => `supabase/functions/${name}/index.ts`)
  .filter((path) => !workflow.includes(path))

assert.equal(missing.length, 0,
  'Every Supabase Edge Function must be included in CI Deno checks. Missing: ' + missing.join(', '))
assert.ok(workflow.includes('supabase/functions/_shared/paypal.ts'),
  'Shared PayPal function code must be included in CI Deno checks.')

const expectedJwt = {
  'admin-authorize-payout': true,
  'paypal-money-in-capture': true,
  'paypal-money-in-create': true,
  'paypal-money-in-webhook': false,
  'paypal-payout': true,
  'paypal-payout-webhook': false,
  'academy-classroom': false,
  'academy-learning': true,
  'audio-asset-access': true,
  'audio-catalog-api': true,
  'call-push': true,
  'phase8-evidence-review': false,
  'cleanup-expired-stories': false,
  'cleanup-stale-live-rooms': false,
  'cleanup-stale-meetwave-rooms': false,
  'delete-tikora-account': true,
  'gamewave-broadcast': true,
  'gamewave-state': true,
  'livekit-recording': true,
  'livekit-recording-webhook': false,
  'livekit-token': false,
  'livekit-test-session': false,
  'manage-live-participant': false,
  'meetwave-api': false,
  'nightstream-access': false,
  'nightstream-admin-control': false,
  'nightstream-age-assurance': false,
  'nightstream-livekit-token': false,
  'nightstream-room-control': false,
  'paypal-capture-order': true,
  'paypal-create-order': true,
  'paypal-public-config': true,
  'paypal-webhook': false,
  'paypal-webhook-sandbox': false,
  'wipay-create-order': false,
  'wipay-verify-return': false,
  'paypal-sandbox-wallet': true,
  'tikora-provider-health': false,
  'tikora-network-api': true,
  'tikora-network-gateway': false,
  'tikora-vision-gateway': false,
  'tikora-supabase-control': true,
  'livekit-admin-control': true,
  'render-admin-control': true,
  'provider-diagnostics': true,
  'system-diagnostics': false,
  'system-recovery': false,
}
assert.deepEqual(functionDirectories, Object.keys(expectedJwt).sort(),
  'The configured Edge Function inventory must match the repository function directories.')
assert.deepEqual([...deployManifest].sort(), functionDirectories,
  'The Edge Function deployment manifest must include every function directory exactly once.')

for (const [name, expected] of Object.entries(expectedJwt)) {
  const section = config.split('\n[').map((item) => item.startsWith('functions.') ? '[' + item : item)
    .find((item) => item.startsWith('[functions.' + name + ']'))
  assert.ok(section, 'Missing explicit Supabase function configuration for ' + name)
  const setting = section.split('\n').find((line) => line.trim().startsWith('verify_jwt'))
  assert.ok(setting, 'Missing explicit verify_jwt setting for ' + name)
  assert.equal(setting.split('=')[1].trim() === 'true', expected,
    'Incorrect verify_jwt setting for ' + name + '; custom-secret endpoints must authenticate in their handler.')
}


for (const name of ['gamewave-broadcast', 'gamewave-state']) {
  const handler = readFileSync(join(functionsRoot, name, 'index.ts'), 'utf8')
  assert.ok(handler.includes('request.headers.get("Authorization")'),
    name + ' must require an Authorization header.')
  assert.ok(handler.includes('auth.getUser(token)'),
    name + ' must independently validate the Supabase user JWT.')
}

for (const name of ['academy-classroom', 'audio-asset-access', 'audio-catalog-api', 'call-push', 'livekit-token', 'manage-live-participant', 'meetwave-api', 'nightstream-access', 'nightstream-admin-control', 'nightstream-age-assurance', 'nightstream-livekit-token', 'nightstream-room-control', 'system-diagnostics', 'system-recovery']) {
  const handler = readFileSync(join(functionsRoot, name, 'index.ts'), 'utf8')
  assert.ok(handler.includes("request.headers.get('Authorization')"),
    name + ' must require an Authorization header when gateway verify_jwt is disabled.')
  assert.match(handler, /\.auth\.getUser\(\)/,
    name + ' must validate the caller with Supabase Auth before privileged operations.')
}

console.log('Verified CI type-check coverage and explicit JWT policy for all ' + functionDirectories.length + ' Supabase Edge Functions and shared PayPal code.')


const visionGatewayHandler = readFileSync(join(functionsRoot, 'tikora-vision-gateway', 'handler.mjs'), 'utf8')
assert.ok(visionGatewayHandler.includes('crypto.subtle.verify'), 'Vision gateway must verify Ed25519 signatures.')
assert.ok(visionGatewayHandler.includes('tikora_vision_claim_gateway_pairing'), 'Vision pairing must claim one-time challenges.')
assert.ok(visionGatewayHandler.includes('tikora_vision_complete_gateway_pairing'), 'Vision pairing must verify and complete challenge signatures.')
assert.ok(visionGatewayHandler.includes('tikora_vision_register_gateway_nonce'), 'Vision gateway requests must reject replayed nonces.')
assert.ok(visionGatewayHandler.includes('/auth/v1/user'), 'Browser gateway enrollment must verify a Supabase user session.')
assert.ok(visionGatewayHandler.includes('gateway_signature_invalid_or_replayed'), 'Invalid or replayed gateway requests must be rejected.')
assert.ok(visionGatewayHandler.includes('tikora_vision_gateway_events') === false, 'Vision event ingestion must not rely on a shadow event table.')

const gatewayHandler = readFileSync(join(functionsRoot, 'tikora-network-gateway', 'handler.mjs'), 'utf8')
assert.match(gatewayHandler, /crypto\.subtle\.verify/)
assert.match(gatewayHandler, /tikora_network_claim_pairing_session/)
assert.match(gatewayHandler, /tikora_network_complete_pairing_session/)
assert.match(gatewayHandler, /tikora_network_register_gateway_nonce/)
assert.match(gatewayHandler, /gateway_signature_invalid/)
