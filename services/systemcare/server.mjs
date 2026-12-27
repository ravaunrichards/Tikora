import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { openApiDocument } from './openapi.mjs'

const SERVICE_NAME = 'tikora-systemcare'
const MAX_BODY_BYTES = 16 * 1024
const ALLOWED_ACTIONS = new Set(['run', 'incidents'])

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })
}

function normalizeConfig(env) {
  const rawUrl = (env.SUPABASE_URL ?? '').trim()
  let supabaseUrl = ''
  try {
    const parsed = new URL(rawUrl)
    if ((parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost')) &&
        !parsed.username && !parsed.password && !parsed.search && !parsed.hash) {
      supabaseUrl = parsed.toString().replace(/\/$/, '')
    }
  } catch { /* configuration remains unavailable */ }
  const configuredOrigins = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  // The standalone SystemCare page must be able to call its own API.
  // Preserve operator-configured origins and add only this canonical service origin.
  const origins = [...new Set([...configuredOrigins, 'https://tikora-systemcare.onrender.com'])]
  return { supabaseUrl, origins }
}

export function createSystemCareHandler({ env = process.env, fetchImpl = fetch } = {}) {
  const config = normalizeConfig(env)

  return async function handle(request) {
    const origin = request.headers.get('origin') ?? ''
    const originAllowed = !origin || !config.origins.length || config.origins.includes(origin)
    const corsOrigin = config.origins.length ? (origin && originAllowed ? origin : '') : '*'
    const cors = corsOrigin ? {
      'access-control-allow-origin': corsOrigin,
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'authorization, apikey, content-type',
      'vary': 'Origin',
    } : {}

    if (!originAllowed) return json({ error: 'Origin is not allowed.' }, 403)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/openapi.json') {
      return json(openApiDocument, 200, cors)
    }

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      const page = await readFile(new URL('./public/index.html', import.meta.url), 'utf8')
      return new Response(page, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'x-frame-options': 'DENY',
          'referrer-policy': 'no-referrer',
          'permissions-policy': 'camera=(), microphone=(), geolocation=()',
          'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          ...cors,
        },
      })
    }

    if (request.method === 'GET' && url.pathname === '/api') {
      return json({
        name: 'TIKORA SystemCare API',
        service: SERVICE_NAME,
        version: '1.0.0',
        status: 'available',
        health: '/api/health',
        readiness: '/api/ready',
        diagnostics: '/api/diagnostics',
        documentation: '/openapi.json',
      }, 200, cors)
    }

    if (request.method === 'GET' && (url.pathname === '/api/health' || url.pathname === '/api/ready' ||
        url.pathname === '/health' || url.pathname === '/ready')) {
      const configured = Boolean(config.supabaseUrl)
      return json({
        service: SERVICE_NAME,
        status: configured ? 'ready' : 'configuration_required',
        checks: { supabaseUrlConfigured: Boolean(config.supabaseUrl) },
      }, configured ? 200 : 503, cors)
    }

    if (url.pathname === '/api/diagnostics' && request.method === 'GET') {
      return json({
        error: 'Method not allowed.',
        method: 'POST',
        path: '/api/diagnostics',
        requiredHeaders: ['Authorization: Bearer <signed-in Tikora access token>', 'apikey: <Supabase public API key>', 'Content-Type: application/json'],
        allowedActions: ['run', 'incidents'],
        example: { action: 'run' },
        documentation: '/',
      }, 405, { ...cors, allow: 'POST, OPTIONS' })
    }

    if (request.method !== 'POST' || url.pathname !== '/api/diagnostics') {
      return json({ error: 'Route not found.' }, 404, cors)
    }
    if (!config.supabaseUrl) {
      return json({ error: 'SystemCare is not configured. Set SUPABASE_URL on this Render service.' }, 503, cors)
    }

    const authorization = request.headers.get('authorization') ?? ''
    if (!/^Bearer\s+\S+$/i.test(authorization)) {
      return json({ error: 'A signed-in Tikora session is required.' }, 401, cors)
    }

    const publicApiKey = request.headers.get('apikey') ?? ''
    if (!publicApiKey || publicApiKey.length > 4096) return json({ error: 'The public Supabase API key is required.' }, 401, cors)

    let body
    try { body = await request.json() } catch { return json({ error: 'Request body must be valid JSON.' }, 400, cors) }
    if (!body || typeof body !== 'object' || Array.isArray(body) || !ALLOWED_ACTIONS.has(body.action)) {
      return json({ error: 'Only the run and incidents diagnostic actions are accepted.' }, 400, cors)
    }

    try {
      const upstream = await fetchImpl(config.supabaseUrl + '/functions/v1/system-diagnostics', {
        method: 'POST',
        headers: {
          authorization,
          apikey: publicApiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({ action: body.action }),
        signal: AbortSignal.timeout(12000),
      })
      const responseText = await upstream.text()
      if (responseText.length > 1024 * 1024) return json({ error: 'Diagnostics provider returned an oversized response.' }, 502, cors)
      let payload
      try { payload = JSON.parse(responseText) } catch {
        return json({ error: 'Diagnostics provider returned an invalid response.' }, 502, cors)
      }
      return json(payload, upstream.status, cors)
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      return json({
        error: timedOut ? 'Diagnostics provider timed out.' : 'Diagnostics provider could not be reached.',
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE',
      }, 502, cors)
    }
  }
}

async function start() {
  const handler = createSystemCareHandler()
  const server = createServer(async (incoming, outgoing) => {
    try {
      const chunks = []
      let size = 0
      for await (const chunk of incoming) {
        size += chunk.length
        if (size > MAX_BODY_BYTES) {
          outgoing.writeHead(413, { 'content-type': 'application/json', 'cache-control': 'no-store' })
          outgoing.end(JSON.stringify({ error: 'Request body is too large.' }))
          return
        }
        chunks.push(chunk)
      }
      const headers = new Headers()
      for (const [key, value] of Object.entries(incoming.headers)) {
        if (Array.isArray(value)) headers.set(key, value.join(', '))
        else if (value !== undefined) headers.set(key, value)
      }
      const method = incoming.method ?? 'GET'
      const request = new Request('http://' + (incoming.headers.host ?? 'localhost') + (incoming.url ?? '/'), {
        method,
        headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
      })
      const response = await handler(request)
      const responseHeaders = Object.fromEntries(response.headers.entries())
      outgoing.writeHead(response.status, responseHeaders)
      outgoing.end(Buffer.from(await response.arrayBuffer()))
    } catch {
      outgoing.writeHead(500, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      outgoing.end(JSON.stringify({ error: 'SystemCare request failed.' }))
    }
  })
  server.requestTimeout = 15000
  server.headersTimeout = 10000
  server.keepAliveTimeout = 5000
  const port = Number(process.env.PORT ?? 10000)
  server.listen(port, '0.0.0.0', () => {
    console.log(SERVICE_NAME + ' listening on port ' + port)
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(() => { process.exitCode = 1 })
}
