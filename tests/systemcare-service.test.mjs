import test from 'node:test'
import assert from 'node:assert/strict'
import { createSystemCareHandler } from '../services/systemcare/server.mjs'

const env = {
  SUPABASE_URL: 'https://project-ref.supabase.co',
  CORS_ORIGINS: 'https://tikora.example',
}
const request = (path, init = {}) => new Request('https://systemcare.example' + path, {
  ...init,
  headers: { origin: 'https://tikora.example', ...(init.headers ?? {}) },
})


test('OpenAPI endpoint documents authentication, request actions, and gateway error responses', async () => {
  const response = await createSystemCareHandler({ env })(request('/openapi.json'))
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.openapi, '3.1.0')
  assert.deepEqual(body.paths['/api/diagnostics'].post.security, [{ BearerAuth: [], SupabaseApiKey: [] }])
  assert.deepEqual(body.paths['/api/diagnostics'].post.requestBody.content['application/json'].schema, { $ref: '#/components/schemas/DiagnosticRequest' })
  assert.ok(body.paths['/api/diagnostics'].post.responses['401'])
  assert.ok(body.paths['/api/diagnostics'].post.responses['502'])
  assert.deepEqual(body.components.schemas.DiagnosticRequest.properties.action.enum, ['run', 'incidents'])
  assert.equal(body.components.securitySchemes.SupabaseApiKey.name, 'apikey')
})

test('root route serves the standalone SystemCare dashboard without exposing or requesting manual tokens', async () => {
  const response = await createSystemCareHandler({ env })(request('/'))
  const html = await response.text()
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /text\/html/i)
  assert.match(response.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
  assert.match(html, /TIKORA SystemCare/)
  assert.match(html, /Admin Centre/)
  assert.match(html, /Do not paste an access token here/)
  assert.doesNotMatch(html, /project-ref\.supabase\.co/)
})

test('SystemCare canonical service origin is allowed while unlisted origins remain blocked', async () => {
  const handler = createSystemCareHandler({ env })
  const allowed = await handler(new Request('https://systemcare.example/health', {
    headers: { origin: 'https://tikora-systemcare.onrender.com' },
  }))
  assert.equal(allowed.status, 200)
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://tikora-systemcare.onrender.com')
  const blocked = await handler(new Request('https://systemcare.example/health', {
    headers: { origin: 'https://attacker.example' },
  }))
  assert.equal(blocked.status, 403)
})

test('GET diagnostics explains that execution is POST-only', async () => {
  const response = await createSystemCareHandler({ env })(request('/api/diagnostics'))
  const body = await response.json()
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('allow'), 'POST, OPTIONS')
  assert.equal(body.method, 'POST')
  assert.deepEqual(body.allowedActions, ['run', 'incidents'])
})

test('health reports ready without exposing configuration values', async () => {
  const response = await createSystemCareHandler({ env })(request('/health'))
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.status, 'ready')
})

test('ready is healthy when required provider configuration is present', async () => {
  const response = await createSystemCareHandler({ env })(request('/ready'))
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.service, 'tikora-systemcare')
  assert.equal(body.status, 'ready')
  assert.equal(body.checks.supabaseUrlConfigured, true)
})

test('ready fails closed when required provider configuration is absent', async () => {
  const handler = createSystemCareHandler({ env: {} })
  const response = await handler(new Request('https://systemcare.example/ready'))
  const body = await response.json()
  assert.equal(response.status, 503)
  assert.equal(body.service, 'tikora-systemcare')
  assert.equal(body.status, 'configuration_required')
  assert.equal(body.checks.supabaseUrlConfigured, false)
})

test('health is not ready when required provider configuration is absent', async () => {
  const handler = createSystemCareHandler({ env: {} })
  const response = await handler(new Request('https://systemcare.example/health'))
  assert.equal(response.status, 503)
  const serviceOriginResponse = await handler(new Request('https://systemcare.example/health', {
    headers: { origin: 'https://tikora-systemcare.onrender.com' },
  }))
  assert.equal(serviceOriginResponse.status, 503)
  assert.equal(serviceOriginResponse.headers.get('access-control-allow-origin'), 'https://tikora-systemcare.onrender.com')
})

test('rejects origins outside the configured allowlist', async () => {
  const response = await createSystemCareHandler({ env })(new Request('https://systemcare.example/health', {
    headers: { origin: 'https://attacker.example' },
  }))
  assert.equal(response.status, 403)
})

test('CORS preflight permits the browser Supabase public API key header', async () => {
  const response = await createSystemCareHandler({ env })(new Request('https://systemcare.example/api/diagnostics', {
    method: 'OPTIONS',
    headers: {
      origin: 'https://tikora.example',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization, apikey, content-type',
    },
  }))
  assert.equal(response.status, 204)
  assert.match(response.headers.get('access-control-allow-headers') ?? '', /apikey/i)
})

test('requires a signed-in session before proxying diagnostics', async () => {
  const response = await createSystemCareHandler({ env })(request('/api/diagnostics', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'run' }),
  }))
  assert.equal(response.status, 401)
})

test('accepts only explicitly allowlisted diagnostic actions', async () => {
  const response = await createSystemCareHandler({ env })(request('/api/diagnostics', {
    method: 'POST',
    headers: { authorization: 'Bearer user-session', apikey: 'public-test-key', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'repair' }),
  }))
  assert.equal(response.status, 400)
})

test('forwards only the allowlisted action and caller JWT to the guarded Edge Function', async () => {
  let captured
  const handler = createSystemCareHandler({
    env,
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return new Response(JSON.stringify({ runId: 'run-1', checks: [] }), {
        status: 200, headers: { 'content-type': 'application/json' },
      })
    },
  })
  const response = await handler(request('/api/diagnostics', {
    method: 'POST',
    headers: { authorization: 'Bearer verified-user-session', apikey: 'public-test-key', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'run', extra: 'must-not-forward' }),
  }))
  assert.equal(response.status, 200)
  assert.equal(captured.url, 'https://project-ref.supabase.co/functions/v1/system-diagnostics')
  assert.equal(captured.init.headers.authorization, 'Bearer verified-user-session')
  assert.equal(captured.init.headers.apikey, 'public-test-key')
  assert.deepEqual(JSON.parse(captured.init.body), { action: 'run' })
})

test('returns a sanitized upstream failure when the provider is unavailable', async () => {
  const handler = createSystemCareHandler({ env, fetchImpl: async () => { throw new Error('private provider detail') } })
  const response = await handler(request('/api/diagnostics', {
    method: 'POST',
    headers: { authorization: 'Bearer session', apikey: 'public-test-key', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'run' }),
  }))
  assert.equal(response.status, 502)
  assert.equal((await response.json()).error, 'Diagnostics provider could not be reached.')
})
