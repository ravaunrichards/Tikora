import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.20.2'

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function checkLiveKit() {
  const url = Deno.env.get('LIVEKIT_URL') ?? ''
  const apiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  const configured = Boolean(url && apiKey && apiSecret)
  if (!configured) return { configured, connected: false }

  try {
    // LiveKit browser clients use ws(s)://, but the server SDK requires an HTTP(S) API URL.
    // Normalize the scheme without changing the configured host, port, or path.
    const serverUrl = new URL(url)
    if (serverUrl.protocol === 'wss:') serverUrl.protocol = 'https:'
    else if (serverUrl.protocol === 'ws:') serverUrl.protocol = 'http:'
    if (serverUrl.protocol !== 'https:' && serverUrl.protocol !== 'http:') {
      return { configured: true, connected: false, reason: 'invalid_server_url_scheme' }
    }
    const normalizedUrl = serverUrl.toString()
    const service = new RoomServiceClient(normalizedUrl.endsWith('/') ? normalizedUrl.slice(0, -1) : normalizedUrl, apiKey, apiSecret)
    await service.listRooms()
    return { configured: true, connected: true }
  } catch {
    return { configured: true, connected: false }
  }
}

async function checkPayPal(appUrl: string) {
  const clientId = Deno.env.get('PAYPAL_CLIENT_ID') ?? ''
  const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET') ?? ''
  const apiBase = (Deno.env.get('PAYPAL_API_BASE') ?? '').replace(/\/$/, '')
  const webhookId = Deno.env.get('PAYPAL_WEBHOOK_ID') ?? ''
  const apiBaseValid = apiBase === 'https://api-m.paypal.com' ||
    apiBase === 'https://api-m.sandbox.paypal.com'
  const appUrlValid = (() => {
    try {
      const parsed = new URL(appUrl)
      return parsed.protocol === 'https:' || parsed.hostname === 'localhost'
    } catch {
      return false
    }
  })()
  const configured = Boolean(clientId && clientSecret && apiBaseValid)
  const base = {
    configured,
    oauthConnected: false,
    webhookIdConfigured: Boolean(webhookId),
    webhookRegistered: false,
    webhookCaptureEventSubscribed: false,
    checkoutReturnUrlConfigured: appUrlValid,
  }
  if (!configured) return base

  try {
    const tokenResponse = await fetch(apiBase + '/v1/oauth2/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(clientId + ':' + clientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    })
    const tokenPayload = await tokenResponse.json().catch(() => ({}))
    if (!tokenResponse.ok || typeof tokenPayload.access_token !== 'string') return base

    let webhookRegistered = false
    let webhookCaptureEventSubscribed = false
    if (webhookId) {
      const webhookResponse = await fetch(
        apiBase + '/v1/notifications/webhooks/' + encodeURIComponent(webhookId),
        { headers: { Authorization: 'Bearer ' + tokenPayload.access_token } },
      )
      if (webhookResponse.ok) {
        const webhook = await webhookResponse.json().catch(() => ({}))
        webhookRegistered = webhook.id === webhookId
        webhookCaptureEventSubscribed = webhookRegistered &&
          Array.isArray(webhook.event_types) &&
          webhook.event_types.some((event: { name?: string }) => event.name === 'PAYMENT.CAPTURE.COMPLETED')
      }
    }

    return {
      ...base,
      oauthConnected: true,
      webhookRegistered,
      webhookCaptureEventSubscribed,
    }
  } catch {
    return base
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  const secret = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!secret) return json({ error: 'Unauthorized' }, 401)
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Health check is not configured' }, 503)

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authorized, error } = await admin.rpc(
    'verify_tikora_stories_cleanup_secret',
    { p_secret: secret },
  )
  if (error) return json({ error: 'Health check authorization is unavailable' }, 503)
  if (authorized !== true) return json({ error: 'Unauthorized' }, 401)

  const { data: configuredAppUrl, error: appUrlError } = await admin.rpc('get_tikora_app_url')
  const appUrl = !appUrlError && typeof configuredAppUrl === 'string' ? configuredAppUrl : ''
  const [livekit, paypal] = await Promise.all([checkLiveKit(), checkPayPal(appUrl)])
  const ready = livekit.connected && paypal.oauthConnected &&
    paypal.webhookRegistered && paypal.webhookCaptureEventSubscribed &&
    paypal.checkoutReturnUrlConfigured

  return json({
    ready,
    checkedAt: new Date().toISOString(),
    livekit,
    paypal,
  })
})
