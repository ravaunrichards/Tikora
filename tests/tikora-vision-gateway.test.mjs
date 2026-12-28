import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { createVisionGatewayHandler } from '../supabase/functions/tikora-vision-gateway/handler.mjs'

const SUPABASE_URL = 'https://project.supabase.co'
const SERVICE_KEY = 'service-role-test-key'
const ANON_KEY = 'publishable-test-key'
const USER_ID = '11111111-1111-4111-8111-111111111111'
const WORKSPACE_ID = '22222222-2222-4222-8222-222222222222'
const PAIRING_ID = '33333333-3333-4333-8333-333333333333'
const GATEWAY_ID = '44444444-4444-4444-8444-444444444444'
const SESSION_TOKEN = 'user-access-token'

function baseEnv(extra = {}) {
  const values = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    SUPABASE_ANON_KEY: ANON_KEY,
    ...extra,
  }
  return { get: (key) => values[key] }
}
function mockResponse(status, value) {
  return new Response(value === null ? null : JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
function b64url(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}
async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

test('health endpoint is public and returns no service secrets', async () => {
  const handler = createVisionGatewayHandler({ env: baseEnv() })
  const response = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/health'))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    ok: true,
    service: 'tikora-vision-gateway',
    protocol: '1',
  })
})

test('CORS preflight uses an empty 204 response and allows configured browser headers', async () => {
  const handler = createVisionGatewayHandler({ env: baseEnv({ TIKORA_VISION_ALLOWED_ORIGINS: 'https://app.example' }) })
  const response = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/health', {
    method: 'OPTIONS',
    headers: { origin: 'https://app.example' },
  }))
  assert.equal(response.status, 204)
  assert.equal(await response.text(), '')
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://app.example')
  assert.match(response.headers.get('access-control-allow-headers') ?? '', /x-tikora-vision-signature/)
  assert.match(response.headers.get('access-control-allow-headers') ?? '', /x-client-info/)
})

test('unconfigured origins are denied when an explicit origin allowlist is set', async () => {
  const handler = createVisionGatewayHandler({ env: baseEnv({ TIKORA_VISION_ALLOWED_ORIGINS: 'https://app.example' }) })
  const response = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/health', {
    headers: { origin: 'https://unexpected.example' },
  }))
  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: 'origin_not_allowed' })
})

test('pairing session creation requires a valid signed-in TIKORA account', async () => {
  const handler = createVisionGatewayHandler({ env: baseEnv() })
  const response = await handler(new Request(
    'https://edge.example/functions/v1/tikora-vision-gateway/v1/workspaces/' + WORKSPACE_ID + '/pairing-sessions',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Local CCTV Gateway' }) },
  ))
  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'authentication_required' })
})

test('pairing session is owner/admin scoped and only the one-time code hash is persisted', async () => {
  let storedSession
  const handler = createVisionGatewayHandler({
    env: baseEnv(),
    now: () => 1_800_000_000_000,
    fetchImpl: async (url, init = {}) => {
      const address = new URL(url)
      if (address.pathname === '/auth/v1/user') {
        assert.equal(init.headers.authorization, 'Bearer ' + SESSION_TOKEN)
        assert.equal(init.headers.apikey, ANON_KEY)
        return mockResponse(200, { id: USER_ID })
      }
      if (address.pathname.endsWith('/tikora_network_workspace_members')) {
        assert.equal(init.headers.get('authorization'), 'Bearer ' + SERVICE_KEY)
        assert.equal(init.headers.get('apikey'), SERVICE_KEY)
        assert.match(address.search, new RegExp('workspace_id=eq.' + WORKSPACE_ID))
        assert.match(address.search, new RegExp('user_id=eq.' + USER_ID))
        return mockResponse(200, [{ role: 'owner', status: 'active' }])
      }
      if (address.pathname.endsWith('/tikora_vision_gateway_pairing_sessions') && init.method === 'POST') {
        storedSession = JSON.parse(init.body)
        return mockResponse(201, [{ id: PAIRING_ID }])
      }
      throw new Error('Unexpected request: ' + address.pathname)
    },
  })
  const response = await handler(new Request(
    'https://edge.example/functions/v1/tikora-vision-gateway/v1/workspaces/' + WORKSPACE_ID + '/pairing-sessions',
    {
      method: 'POST',
      headers: { authorization: 'Bearer ' + SESSION_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Local CCTV Gateway' }),
    },
  ))
  const data = await response.json()
  assert.equal(response.status, 201)
  assert.equal(data.pairing_id, PAIRING_ID)
  assert.equal(data.pairing_code.length, 43)
  assert.equal(data.expires_in_seconds, 300)
  assert.equal(storedSession.workspace_id, WORKSPACE_ID)
  assert.equal(storedSession.created_by, USER_ID)
  assert.equal(storedSession.code_hash, await hash(data.pairing_code))
  assert.equal('pairing_code' in storedSession, false)
})

test('pairing claim and completion require a valid Ed25519 challenge signature', async () => {
  const keyPair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])
  const publicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey))
  const publicKey = b64url(publicBytes)
  const code = b64url(crypto.getRandomValues(new Uint8Array(32)))
  let sessionRecord = null
  const handler = createVisionGatewayHandler({
    env: baseEnv(),
    now: () => 1_800_000_000_000,
    fetchImpl: async (url, init = {}) => {
      const address = new URL(url)
      if (address.pathname.endsWith('/rpc/tikora_vision_claim_gateway_pairing')) {
        const args = JSON.parse(init.body)
        assert.equal(args.p_code_hash, await hash(code))
        assert.equal(args.p_public_key, publicKey)
        sessionRecord = {
          id: PAIRING_ID,
          workspace_id: WORKSPACE_ID,
          public_key: publicKey,
          challenge_hash: args.p_challenge_hash,
          gateway_id: GATEWAY_ID,
          expires_at: new Date(1_800_000_300_000).toISOString(),
          claimed_at: new Date(1_800_000_000_000).toISOString(),
          completed_at: null,
        }
        return mockResponse(200, [{
          pairing_id: PAIRING_ID,
          workspace_id: WORKSPACE_ID,
          gateway_id: GATEWAY_ID,
          expires_at: sessionRecord.expires_at,
        }])
      }
      if (address.pathname.endsWith('/tikora_vision_gateway_pairing_sessions')) {
        return mockResponse(200, [sessionRecord])
      }
      if (address.pathname.endsWith('/rpc/tikora_vision_complete_gateway_pairing')) {
        assert.equal(JSON.parse(init.body).p_pairing_id, PAIRING_ID)
        return mockResponse(200, true)
      }
      throw new Error('Unexpected request: ' + address.pathname)
    },
  })

  const claimResponse = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/pairing/claim', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      code,
      name: 'Local CCTV Gateway',
      public_key: publicKey,
      operating_system: 'Windows',
      agent_version: '1.0.0',
      capabilities: { onvifDiscovery: true },
    }),
  }))
  const claim = await claimResponse.json()
  assert.equal(claimResponse.status, 200)
  assert.equal(claim.gateway_id, GATEWAY_ID)
  assert.equal(await hash(claim.challenge), sessionRecord.challenge_hash)

  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: 'Ed25519' },
    keyPair.privateKey,
    new TextEncoder().encode(PAIRING_ID + '\n' + claim.challenge),
  ))
  const completeResponse = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/pairing/complete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      pairing_id: PAIRING_ID,
      challenge: claim.challenge,
      signature: b64url(signature),
    }),
  }))
  assert.equal(completeResponse.status, 200)
  assert.deepEqual(await completeResponse.json(), { status: 'paired', gateway_id: GATEWAY_ID })
})

test('gateway heartbeat refuses unsigned requests and does not write to the database', async () => {
  let requests = 0
  const handler = createVisionGatewayHandler({
    env: baseEnv(),
    fetchImpl: async () => { requests += 1; return mockResponse(500, {}) },
  })
  const response = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/gateway/heartbeat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  }))
  assert.equal(response.status, 401)
  assert.equal(requests, 0)
})


test('gateway heartbeat accepts a valid Ed25519 signature and atomically records its nonce', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const publicDer = publicKey.export({ format: 'der', type: 'spki' })
  const publicRaw = publicDer.subarray(publicDer.length - 32)
  const bodyText = '{}'
  const timestamp = '1800000000000'
  const nonce = '55555555-5555-4555-8555-555555555555'
  const pathname = '/functions/v1/tikora-vision-gateway/v1/gateway/heartbeat'
  const canonical = ['POST', pathname, timestamp, nonce, await hash(bodyText)].join('\n')
  const signature = sign(null, Buffer.from(canonical), privateKey)
  const seen = []
  const handler = createVisionGatewayHandler({
    env: baseEnv(),
    now: () => Number(timestamp),
    fetchImpl: async (url, init = {}) => {
      const address = new URL(url)
      seen.push({ path: address.pathname, method: init.method ?? 'GET' })
      if (address.pathname.endsWith('/tikora_vision_gateways') && init.method === 'GET') {
        return mockResponse(200, [{
          id: GATEWAY_ID,
          workspace_id: WORKSPACE_ID,
          public_key: b64url(publicRaw),
          status: 'active',
        }])
      }
      if (address.pathname.endsWith('/rpc/tikora_vision_register_gateway_nonce')) {
        const args = JSON.parse(init.body)
        assert.equal(args.p_gateway_id, GATEWAY_ID)
        assert.equal(args.p_nonce, nonce)
        return mockResponse(200, true)
      }
      if (address.pathname.endsWith('/tikora_vision_gateways') && init.method === 'PATCH') {
        assert.equal(JSON.parse(init.body).status, 'active')
        return mockResponse(204, null)
      }
      throw new Error('Unexpected request: ' + address.pathname)
    },
  })
  const result = await handler(new Request('https://edge.example' + pathname, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tikora-vision-gateway-id': GATEWAY_ID,
      'x-tikora-vision-timestamp': timestamp,
      'x-tikora-vision-nonce': nonce,
      'x-tikora-vision-signature': b64url(signature),
    },
    body: bodyText,
  }))
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { status: 'active', server_time: new Date(Number(timestamp)).toISOString() })
  assert.equal(seen.filter((item) => item.path.endsWith('/rpc/tikora_vision_register_gateway_nonce')).length, 1)
})

test('malformed inventory payloads are rejected before signature or database processing', async () => {
  let requests = 0
  const handler = createVisionGatewayHandler({
    env: baseEnv(),
    fetchImpl: async () => { requests += 1; return mockResponse(500, {}) },
  })
  const response = await handler(new Request('https://edge.example/functions/v1/tikora-vision-gateway/v1/gateway/inventory', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ cameras: 'not-an-array' }),
  }))
  assert.equal(response.status, 400)
  assert.equal(requests, 0)
})
