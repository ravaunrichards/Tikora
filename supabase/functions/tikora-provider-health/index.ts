import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
function liveKitHttpUrl(value: string): string {
  let endpoint: URL
  try { endpoint = new URL(value.trim()) }
  catch { throw new Error('LIVEKIT_URL is not a valid URL.') }
  if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
  else if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
  if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') {
    throw new Error('LIVEKIT_URL must use a secure wss:// or https:// endpoint.')
  }
  return endpoint.toString().replace(/\/$/, '')
}


async function checkLiveKit() {
  const url = Deno.env.get('LIVEKIT_URL') ?? ''
  const apiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  const configured = Boolean(url && !isPlaceholderCredential(apiKey) && !isPlaceholderCredential(apiSecret))
  if (!configured) return { configured, connected: false }

  try {
    const service = new RoomServiceClient(liveKitHttpUrl(url), apiKey, apiSecret)
    await service.listRooms()
    return { configured: true, connected: true }
  } catch {
    return { configured: true, connected: false }
  }
}

async function checkPayPal(appUrl: string, environment: 'live' | 'sandbox') {
  const prefix = environment === 'sandbox' ? 'PAYPAL_SANDBOX' : 'PAYPAL_LIVE'
  const legacy = environment === 'live'
  const clientId = Deno.env.get(prefix + '_CLIENT_ID') ?? (legacy ? Deno.env.get('PAYPAL_CLIENT_ID') : undefined) ?? ''
  const clientSecret = Deno.env.get(prefix + '_CLIENT_SECRET') ?? (legacy ? Deno.env.get('PAYPAL_CLIENT_SECRET') : undefined) ?? ''
  const apiBase = (Deno.env.get(prefix + '_API_BASE') ?? (legacy ? Deno.env.get('PAYPAL_API_BASE') : undefined) ?? '').replace(/\/$/, '')
  const webhookId = Deno.env.get(prefix + '_WEBHOOK_ID') ?? (legacy ? Deno.env.get('PAYPAL_WEBHOOK_ID') : undefined) ?? ''
  const expectedApiBase = environment === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com'
  const apiBaseValid = apiBase === expectedApiBase
  const appUrlValid = (() => {
    try {
      const parsed = new URL(appUrl)
      return parsed.protocol === 'https:' || parsed.hostname === 'localhost'
    } catch {
      return false
    }
  })()
  const configured = Boolean(!isPlaceholderCredential(clientId) && !isPlaceholderCredential(clientSecret) && apiBaseValid)
  const base = {
    configured,
    oauthConnected: false,
    webhookIdConfigured: !isPlaceholderCredential(webhookId),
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
  const [livekit, paypalSandbox, paypalLive] = await Promise.all([
    checkLiveKit(), checkPayPal(appUrl, 'sandbox'), checkPayPal(appUrl, 'live'),
  ])
  const ready = livekit.connected && paypalSandbox.oauthConnected &&
    paypalSandbox.webhookRegistered && paypalSandbox.webhookCaptureEventSubscribed &&
    paypalSandbox.checkoutReturnUrlConfigured

  return json({
    ready,
    checkedAt: new Date().toISOString(),
    livekit,
    paypalSandbox,
    paypalLive,
  })
})
