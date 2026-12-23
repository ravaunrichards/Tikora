import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function liveKitHttpUrl(value: string) {
  const endpoint = new URL(value.trim())
  if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
  else if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
  if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') {
    throw new Error('LiveKit endpoint must use secure transport.')
  }
  return endpoint.toString().replace(/\/$/, '')
}

async function checkLiveKit() {
  const url = Deno.env.get('LIVEKIT_URL') ?? ''
  const key = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const secret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  const configured = !isPlaceholderCredential(url) &&
    !isPlaceholderCredential(key) && !isPlaceholderCredential(secret)
  if (!configured) return { configured: false, connected: false, detail: 'LiveKit server secrets are missing or contain placeholders.' }
  try {
    await new RoomServiceClient(liveKitHttpUrl(url), key, secret).listRooms()
    return { configured: true, connected: true, detail: 'LiveKit authenticated and returned room inventory.' }
  } catch {
    return { configured: true, connected: false, detail: 'LiveKit rejected the connection or room-service request.' }
  }
}

async function checkPayPal(environment: 'live' | 'sandbox', appUrl: string) {
  const prefix = environment === 'sandbox' ? 'PAYPAL_SANDBOX' : 'PAYPAL_LIVE'
  const legacy = environment === 'live'
  const read = (suffix: string, oldName?: string) =>
    Deno.env.get(prefix + '_' + suffix) ??
    (legacy && oldName ? Deno.env.get(oldName) : undefined) ?? ''
  const clientId = read('CLIENT_ID', 'PAYPAL_CLIENT_ID')
  const clientSecret = read('CLIENT_SECRET', 'PAYPAL_CLIENT_SECRET')
  const apiBase = read('API_BASE', 'PAYPAL_API_BASE').replace(/\/$/, '')
  const webhookId = read('WEBHOOK_ID', 'PAYPAL_WEBHOOK_ID')
  const expectedBase = environment === 'sandbox'
    ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com'
  const configured = !isPlaceholderCredential(clientId) &&
    !isPlaceholderCredential(clientSecret) && apiBase === expectedBase
  const checkoutReturnUrlConfigured = (() => {
    try {
      const parsed = new URL(appUrl)
      return parsed.protocol === 'https:' || parsed.hostname === 'localhost'
    } catch { return false }
  })()
  const result = {
    configured,
    oauthConnected: false,
    webhookIdConfigured: !isPlaceholderCredential(webhookId),
    webhookRegistered: false,
    webhookCaptureEventSubscribed: false,
    checkoutReturnUrlConfigured,
    detail: '',
  }
  if (!configured) {
    result.detail = 'PayPal credentials or the environment-specific API endpoint are not configured.'
    return result
  }
  try {
    const tokenResponse = await fetch(apiBase + '/v1/oauth2/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(clientId + ':' + clientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    })
    const token = await tokenResponse.json().catch(() => ({}))
    if (!tokenResponse.ok || typeof token.access_token !== 'string') {
      result.detail = 'PayPal OAuth authentication failed.'
      return result
    }
    result.oauthConnected = true
    if (result.webhookIdConfigured) {
      const response = await fetch(apiBase + '/v1/notifications/webhooks/' + encodeURIComponent(webhookId), {
        headers: { Authorization: 'Bearer ' + token.access_token },
      })
      if (response.ok) {
        const webhook = await response.json().catch(() => ({}))
        result.webhookRegistered = webhook.id === webhookId
        result.webhookCaptureEventSubscribed = result.webhookRegistered &&
          Array.isArray(webhook.event_types) &&
          webhook.event_types.some((event: { name?: string }) => event.name === 'PAYMENT.CAPTURE.COMPLETED')
      }
    }
    result.detail = result.oauthConnected
      ? 'PayPal OAuth verified; webhook registration and capture subscription are reported separately.'
      : 'PayPal verification did not complete.'
    return result
  } catch {
    result.detail = 'PayPal could not be reached for verification.'
    return result
  }
}

async function checkRender() {
  const key = Deno.env.get('RENDER_API_KEY') ?? ''
  const configured = !isPlaceholderCredential(key)
  if (!configured) return { configured: false, connected: false, detail: 'RENDER_API_KEY is missing or contains a placeholder.' }
  try {
    const response = await fetch('https://api.render.com/v1/services?limit=1&includePreviews=false', {
      headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
    })
    if (response.ok) return { configured: true, connected: true, detail: 'Render API authentication succeeded.' }
    if (response.status === 401) return { configured: true, connected: false, detail: 'Render rejected the API key.' }
    if (response.status === 403) return { configured: true, connected: false, detail: 'Render denied access to the services endpoint.' }
    return { configured: true, connected: false, detail: 'Render API returned HTTP ' + response.status + '.' }
  } catch {
    return { configured: true, connected: false, detail: 'Render could not be reached for verification.' }
  }
}


type RenderEnvEntry = { key?: string; value?: string }
type RenderServiceAudit = {
  id: string; name: string; type: string; inventoryStatus: string; keyNames: string[];
  directKeyNames: string[]; groupKeyNames: string[];
  paypalSandbox: Record<string, unknown>; paypalLive: Record<string, unknown>;
  livekit: Record<string, unknown>; securityFindings: string[];
}
function unwrapRows(payload: any, key: string): any[] {
  if (!Array.isArray(payload)) return []
  return payload.map((row) => row?.[key] && typeof row[key] === 'object' ? row[key] : row)
}
async function renderGet(url: string, apiKey: string) {
  return await fetch(url, {
    headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  })
}
async function renderPaged(url: string, apiKey: string): Promise<any[]> {
  const output: any[] = []
  let cursor = ''
  for (let page = 0; page < 10; page++) {
    const target = new URL(url)
    target.searchParams.set('limit', '100')
    if (cursor) target.searchParams.set('cursor', cursor)
    const response = await renderGet(target.toString(), apiKey)
    if (!response.ok) throw new Error('Render API returned HTTP ' + response.status + '.')
    const payload = await response.json()
    if (!Array.isArray(payload)) break
    output.push(...payload)
    const next = payload.length ? payload[payload.length - 1]?.cursor : ''
    if (!next || payload.length < 100) break
    cursor = String(next)
  }
  return output
}
function envKeySet(entries: any[]): Map<string, string> {
  const result = new Map<string, string>()
  for (const row of entries) {
    const item = row?.envVar && typeof row.envVar === 'object' ? row.envVar : row
    if (typeof item?.key === 'string') result.set(item.key, typeof item.value === 'string' ? item.value : '')
  }
  return result
}
async function testPayPalForService(env: Map<string, string>, mode: 'sandbox' | 'live') {
  const prefix = mode === 'sandbox' ? 'PAYPAL_SANDBOX' : 'PAYPAL_LIVE'
  const base = mode === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com'
  const clientId = env.get(prefix + '_CLIENT_ID') ?? ''
  const secret = env.get(prefix + '_CLIENT_SECRET') ?? ''
  const apiBase = (env.get(prefix + '_API_BASE') ?? '').replace(/\/$/, '')
  const webhookId = env.get(prefix + '_WEBHOOK_ID') ?? ''
  const anyConfigured = Boolean(clientId || secret || apiBase || webhookId)
  if (!anyConfigured) return { status: 'not_configured', configured: false, oauthConnected: false, webhookRegistered: false }
  if (!clientId || !secret || !apiBase) {
    return { status: 'missing', configured: false, oauthConnected: false, webhookRegistered: false }
  }
  if (apiBase !== base) {
    return { status: 'failed', configured: true, oauthConnected: false, webhookRegistered: false, detail: 'Environment-specific PayPal API endpoint does not match the selected environment.' }
  }
  try {
    const tokenResponse = await fetch(base + '/v1/oauth2/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(clientId + ':' + secret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(10000),
    })
    const token = await tokenResponse.json().catch(() => ({}))
    if (!tokenResponse.ok || typeof token.access_token !== 'string') {
      return { status: 'failed', configured: true, oauthConnected: false, webhookRegistered: false, httpStatus: tokenResponse.status }
    }
    let webhookRegistered = false
    let captureEventSubscribed = false
    if (webhookId) {
      const webhookResponse = await fetch(base + '/v1/notifications/webhooks/' + encodeURIComponent(webhookId), {
        headers: { Authorization: 'Bearer ' + token.access_token },
        signal: AbortSignal.timeout(10000),
      })
      if (webhookResponse.ok) {
        const webhook = await webhookResponse.json().catch(() => ({}))
        webhookRegistered = webhook.id === webhookId
        captureEventSubscribed = webhookRegistered && Array.isArray(webhook.event_types) &&
          webhook.event_types.some((event: { name?: string }) => event.name === 'PAYMENT.CAPTURE.COMPLETED')
      }
    }
    return {
      status: !webhookId || !webhookRegistered || !captureEventSubscribed ? 'warning' : 'passed',
      configured: true, oauthConnected: true, webhookIdConfigured: Boolean(webhookId),
      webhookRegistered, captureEventSubscribed,
    }
  } catch {
    return { status: 'failed', configured: true, oauthConnected: false, webhookRegistered: false }
  }
}
async function testLiveKitForService(env: Map<string, string>) {
  const url = env.get('LIVEKIT_URL') ?? ''
  const key = env.get('LIVEKIT_API_KEY') ?? ''
  const secret = env.get('LIVEKIT_API_SECRET') ?? ''
  if (!url && !key && !secret) return { status: 'not_configured', configured: false, connected: false }
  if (!url || !key || !secret) return { status: 'missing', configured: false, connected: false }
  try {
    await new RoomServiceClient(liveKitHttpUrl(url), key, secret).listRooms()
    return { status: 'passed', configured: true, connected: true }
  } catch {
    return { status: 'failed', configured: true, connected: false }
  }
}
async function checkRenderInventory() {
  const apiKey = Deno.env.get('RENDER_API_KEY') ?? ''
  if (!apiKey || isPlaceholderCredential(apiKey)) {
    return { status: 'not_tested', message: 'RENDER_API_KEY is not configured in the provider-diagnostics Edge Function.', services: [], total: 0 }
  }
  try {
    const serviceRows = await renderPaged('https://api.render.com/v1/services?includePreviews=false', apiKey)
    const services = serviceRows.map((row) => row?.service && typeof row.service === 'object' ? row.service : row)
    const tikora = services.filter((service) => {
      const repo = typeof service?.repo === 'string' ? service.repo.replace(/\.git$/i, '').replace(/\/$/, '').toLowerCase() : ''
      return repo === 'https://github.com/ravaunrichards/tikora'
    })
    let groupInventoryAvailable = true
    const groupRows = await renderPaged('https://api.render.com/v1/env-groups', apiKey).catch(() => { groupInventoryAvailable = false; return [] })
    const groups = groupRows.map((row) => row?.envGroup && typeof row.envGroup === 'object' ? row.envGroup : row)
    const groupDetails = await Promise.all(groups.map(async (group) => {
      if (!group?.id) return null
      const response = await renderGet('https://api.render.com/v1/env-groups/' + encodeURIComponent(group.id), apiKey)
      if (!response.ok) return null
      const detail = await response.json()
      const links = Array.isArray(detail?.serviceLinks) ? detail.serviceLinks : []
      const values = envKeySet(Array.isArray(detail?.envVars) ? detail.envVars : [])
      const keys = [...values.keys()]
      return { links, keys, values }
    }))
    if (groupDetails.some((detail) => detail === null)) groupInventoryAvailable = false
    const groupKeysByService = new Map<string, Set<string>>()
    const groupValuesByService = new Map<string, Map<string, string>>()
    for (const detail of groupDetails) {
      if (!detail) continue
      for (const link of detail.links) {
        if (!link?.id) continue
        const set = groupKeysByService.get(String(link.id)) ?? new Set<string>()
        detail.keys.forEach((key: string) => set.add(key))
        groupKeysByService.set(String(link.id), set)
        const values = groupValuesByService.get(String(link.id)) ?? new Map<string, string>()
        detail.values.forEach((value: string, key: string) => values.set(key, value))
        groupValuesByService.set(String(link.id), values)
      }
    }
    const paypalCache = new Map<string, Promise<any>>()
    const livekitCache = new Map<string, Promise<any>>()
    const getPaypal = (env: Map<string, string>, mode: 'sandbox' | 'live') => {
      const prefix = mode === 'sandbox' ? 'PAYPAL_SANDBOX' : 'PAYPAL_LIVE'
      const signature = [prefix, env.get(prefix + '_CLIENT_ID') ?? '', env.get(prefix + '_CLIENT_SECRET') ?? '', env.get(prefix + '_API_BASE') ?? '', env.get(prefix + '_WEBHOOK_ID') ?? ''].join('\\u0000')
      if (!paypalCache.has(signature)) paypalCache.set(signature, testPayPalForService(env, mode))
      return paypalCache.get(signature)!
    }
    const getLiveKit = (env: Map<string, string>) => {
      const signature = [env.get('LIVEKIT_URL') ?? '', env.get('LIVEKIT_API_KEY') ?? '', env.get('LIVEKIT_API_SECRET') ?? ''].join('\\u0000')
      if (!livekitCache.has(signature)) livekitCache.set(signature, testLiveKitForService(env))
      return livekitCache.get(signature)!
    }
    const audited: RenderServiceAudit[] = await Promise.all(tikora.map(async (service) => {
      const id = String(service.id ?? '')
      const name = String(service.name ?? id)
      const type = String(service.type ?? service.serviceType ?? 'unknown')
      let direct = new Map<string, string>()
      let envRead = true
      try {
        const rows = await renderPaged('https://api.render.com/v1/services/' + encodeURIComponent(id) + '/env-vars', apiKey)
        direct = envKeySet(rows)
      } catch { envRead = false }
      const groupKeys = groupKeysByService.get(id) ?? new Set<string>()
      const combined = new Map<string, string>(groupValuesByService.get(id) ?? [])
      for (const [key, value] of direct) combined.set(key, value)
      const allKeys = new Set([...direct.keys(), ...groupKeys])
      const isStatic = type === 'static_site' || type === 'static'
      const findings: string[] = []
      const paypalSecretKeys = ['PAYPAL_SANDBOX_CLIENT_SECRET', 'PAYPAL_LIVE_CLIENT_SECRET', 'PAYPAL_CLIENT_SECRET']
      if (isStatic && paypalSecretKeys.some((key) => allKeys.has(key))) findings.push('PayPal client secret key is configured on a static site; review and move server-side.')
      if (isStatic && allKeys.has('LIVEKIT_API_SECRET')) findings.push('LiveKit API secret key is configured on a static site; review and move server-side.')
      if (isStatic) {
        const exposedSecretKeys = [...allKeys].filter((key) => {
          const value = combined.get(key) ?? ''
          return value.length > 0 &&
            /(SECRET|PASSWORD|PRIVATE_KEY|ACCESS_TOKEN|CLIENT_SECRET|SERVICE_ROLE|SERVICE_API_KEY|JWT_SIGNING|MANAGEMENT_API_TOKEN)/i.test(key) &&
            !/(PUBLISHABLE|PUBLIC|ANON)/i.test(key)
        })
        for (const key of exposedSecretKeys) {
          if (!findings.some((finding) => finding.includes(key))) findings.push('Potential private credential key ' + key + ' is configured on a static site; verify it is not bundled into public assets.')
        }
      }
      if (!envRead) findings.push('Could not read this service environment inventory.')
      const applicable = !isStatic
      const sandbox = applicable ? await getPaypal(combined, 'sandbox') : { status: 'not_tested', reason: 'Static-site service; server-side provider authentication not run.' }
      const live = applicable ? await getPaypal(combined, 'live') : { status: 'not_tested', reason: 'Static-site service; server-side provider authentication not run.' }
      const paypalSandboxResult = sandbox
      const paypalLiveResult = live
      const lk = applicable ? await getLiveKit(combined) : { status: 'not_tested', reason: 'Static-site service; server-side provider authentication not run.' }
      const livekitResult = lk
      return {
        id, name, type, inventoryStatus: envRead ? (groupInventoryAvailable ? 'passed' : 'warning') : 'failed', directKeyNames: [...direct.keys()].sort(), groupKeyNames: [...groupKeys].sort(),
        keyNames: [...allKeys].sort(), paypalSandbox: paypalSandboxResult, paypalLive: paypalLiveResult,
        livekit: livekitResult, securityFindings: findings,
      }
    }))
    return {
      status: audited.some((service) => service.securityFindings.length || service.paypalSandbox.status === 'failed' || service.paypalLive.status === 'failed' || service.livekit.status === 'failed') || !groupInventoryAvailable || audited.some((service) => service.inventoryStatus !== 'passed')
        ? 'warning' : audited.length ? 'passed' : 'not_tested',
      message: 'Audited all TIKORA repository services returned by Render. Secret values are not included in this response.',
      total: audited.length, services: audited,
      scope: 'TIKORA GitHub repository services; direct and linked environment-group keys; PayPal OAuth/webhook and LiveKit server authentication tested using the effective server-side service configuration. Secret values are never returned.',
      groupInventory: { status: groupInventoryAvailable ? 'passed' : 'warning', groupsDiscovered: groups.length, groupsRead: groupDetails.filter(Boolean).length },
    }
  } catch {
    return { status: 'failed', message: 'Render service/environment inventory could not be completed.', total: 0, services: [] }
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authentication required.' }, 401)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: 'Provider diagnostics are not configured.' }, 503)

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ error: 'Invalid or expired session.' }, 401)

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: grant, error: grantError } = await admin
    .from('tikora_admins').select('role').eq('user_id', authData.user.id).maybeSingle()
  if (grantError || grant?.role !== 'super_admin') return json({ error: 'Super Admin authorization required.' }, 403)

  const { data: configuredAppUrl, error: appUrlError } = await admin.rpc('get_tikora_app_url')
  const appUrl = !appUrlError && typeof configuredAppUrl === 'string' ? configuredAppUrl : ''
  const [livekit, paypalSandbox, paypalLive, render, renderInventory] = await Promise.all([
    checkLiveKit(), checkPayPal('sandbox', appUrl), checkPayPal('live', appUrl), checkRender(), checkRenderInventory(),
  ])
  return json({
    checkedAt: new Date().toISOString(),
    providers: { livekit, paypalSandbox, paypalLive, render },
    renderInventory,
    android: { status: 'ci_only', detail: 'Android delivery is verified by GitHub Actions, not by this server-side provider probe.' },
  })
})
