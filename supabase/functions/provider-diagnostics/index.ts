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
  const [livekit, paypalSandbox, paypalLive, render] = await Promise.all([
    checkLiveKit(), checkPayPal('sandbox', appUrl), checkPayPal('live', appUrl), checkRender(),
  ])
  return json({
    checkedAt: new Date().toISOString(),
    providers: { livekit, paypalSandbox, paypalLive, render },
    android: { status: 'ci_only', detail: 'Android delivery is verified by GitHub Actions, not by this server-side provider probe.' },
  })
})
