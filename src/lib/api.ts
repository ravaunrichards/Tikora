import { supabase } from './supabase'

const apiBase = String(import.meta.env.VITE_TIKORA_API_URL || '').replace(/\/+$/, '')
const apiEnabled = import.meta.env.VITE_TIKORA_API_ENABLED === 'true'

// Share a single refresh operation across concurrent API calls. Without this,
// simultaneous requests can race rotating refresh tokens and invalidate a
// session that another request has just refreshed.
let refreshInFlight: Promise<string> | null = null

export async function refreshTikoraAccessToken(): Promise<string> {
  return refreshAccessToken()
}

function isInvalidRefreshTokenError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const value = error as { message?: unknown; code?: unknown; status?: unknown }
  const message = typeof value.message === 'string' ? value.message : ''
  const code = typeof value.code === 'string' ? value.code : ''
  return code === 'refresh_token_not_found'
    || (Number(value.status) === 400 && /invalid refresh token|refresh token not found/i.test(message))
}

async function refreshAccessToken(): Promise<string> {
  const client = supabase
  if (!client) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshed = await client.auth.refreshSession()
      if (refreshed.error) {
        if (isInvalidRefreshTokenError(refreshed.error)) {
          // The stored refresh token no longer exists on the Auth server. Clear
          // only this browser/device session; never revoke the user's other sessions.
          await client.auth.signOut({ scope: 'local' })
          throw new Error('Your Tikora session expired or was invalidated. This device session was safely reset. Sign in again to continue.')
        }
        throw new Error('Tikora could not refresh your session. Check your connection and try again.')
      }
      if (!refreshed.data.session?.access_token) {
        throw new Error('Your Tikora session expired. Sign in to Tikora again, then reopen LIVE.')
      }
      return refreshed.data.session.access_token
    })().finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

async function getAccessToken(forceRefresh = false, rejectedToken?: string): Promise<string> {
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  const current = await supabase.auth.getSession()
  if (current.error) throw new Error('Tikora could not verify your session. Please sign in again.')
  const session = current.data.session
  const expiresAt = session?.expires_at ? session.expires_at * 1000 : 0
  // Another concurrent request may already have refreshed the rejected token.
  if (forceRefresh && rejectedToken && session?.access_token && session.access_token !== rejectedToken) {
    return session.access_token
  }
  if (forceRefresh || !session?.access_token || !expiresAt || expiresAt <= Date.now() + 60_000) {
    return refreshAccessToken()
  }
  return session.access_token
}

function isUnauthorized(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const context = (error as { context?: { status?: number } }).context
  return context?.status === 401
}

function isRetryableLiveKitTokenError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const value = error as { context?: { status?: number }; message?: string; name?: string }
  const status = value.context?.status
  if (status === 404 || status === 408 || status === 425 || status === 429 || (status !== undefined && status >= 500)) return true
  if (status === 401 || status === 403 || status === 400) return false
  return /fetch|network|timeout|temporarily unavailable|connection reset/i.test(
    (value.message ?? '') + ' ' + (value.name ?? ''),
  )
}

async function invokeFunction<T>(functionName: string, body: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  let accessToken = await getAccessToken()
  const invoke = (token: string) => supabase!.functions.invoke<T>(functionName, {
    body: body as Record<string, unknown>,
    headers: { ...extraHeaders, Authorization: 'Bearer ' + token },
  })
  let result = await invoke(accessToken)
  if (result.error && isUnauthorized(result.error)) {
    accessToken = await getAccessToken(true, accessToken)
    result = await invoke(accessToken)
  }

  // Token issuance is safe to retry: it signs a short-lived room token and
  // does not create a second database room. Recover from brief Edge/API
  // propagation and network faults without replaying unrelated mutations.
  if (functionName === 'livekit-token') {
    for (let attempt = 0; result.error && attempt < 2 && isRetryableLiveKitTokenError(result.error); attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 350 : 900))
      result = await invoke(accessToken)
      if (result.error && isUnauthorized(result.error)) {
        accessToken = await getAccessToken(true, accessToken)
        result = await invoke(accessToken)
      }
    }
  }

  if (result.error) throw new Error(result.error.message || 'Tikora request failed.')
  return result.data as T
}

async function fetchWithSession(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  let accessToken = await getAccessToken()
  const send = (token: string) => fetch(input, {
    ...init,
    headers: { ...Object.fromEntries(new Headers(init.headers).entries()), authorization: 'Bearer ' + token },
  })
  let response = await send(accessToken)
  if (response.status === 401) {
    accessToken = await getAccessToken(true)
    response = await send(accessToken)
  }
  return response
}

export async function tikoraApi<T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  // LIVE token issuance must use the same refreshed Supabase session as the Edge Function.
  // Bypass the Render gateway's duplicate session validator for this single route.
  if (path === '/v1/live/token') return invokeFunction<T>('livekit-token', options.body ?? {})
  // MeetWave shares the canonical Supabase project and session with the working Main Service.
  // Route directly to its deployed Edge Function so frontend/gateway branch differences cannot split meeting state.
  if (path === '/v1/meetwave') return invokeFunction<T>('meetwave-api', options.body ?? {}, options.idempotencyKey ? { 'idempotency-key': options.idempotencyKey } : {})
  // PayPal wallet checkout calls the verified Supabase Edge Functions directly.
  // This avoids API-gateway routing/CORS failures before the payment handlers run,
  // while preserving the user's refreshed Supabase JWT and server-side validation.
  const paymentFunctions: Record<string, string> = {
    '/v1/commerce/checkout/orders': 'paypal-create-order',
    '/v1/commerce/checkout/capture': 'paypal-capture-order',
    '/v1/commerce/paypal/public-config': 'paypal-public-config',
    '/v1/commerce/paypal/sandbox-wallet': 'paypal-sandbox-wallet',
  }
  const paymentFunction = paymentFunctions[path]
  if (paymentFunction) return invokeFunction<T>(paymentFunction, options.body ?? {})

  // The public catalogue is a read-only, authenticated Supabase query. Keep it
  // independent of the optional Render gateway so a gateway outage or routing
  // failure cannot make valid Recharge packages disappear from the UI.
  if (path === '/v1/commerce/coin-packages') {
    const { data, error } = await supabase.from('wallet_topup_packages')
      .select('id, label, coins, amount, currency_code')
      .eq('active', true).order('display_order', { ascending: true })
    if (error) throw new Error(error.message)
    return (data ?? []) as T
  }

  if (!apiBase || !apiEnabled) {
    // Preserve existing production deployments until their gateway cutover is enabled.
    const edgeFunctions: Record<string, string> = {
      '/v1/live/token': 'livekit-token',
      '/v1/meetwave': 'meetwave-api',
      '/v1/commerce/checkout/orders': 'paypal-create-order',
      '/v1/commerce/checkout/capture': 'paypal-capture-order',
      '/v1/commerce/paypal/public-config': 'paypal-public-config',
      '/v1/commerce/paypal/sandbox-wallet': 'paypal-sandbox-wallet',
    }
    const functionName = edgeFunctions[path]
    if (!functionName) throw new Error('Tikora API Gateway is not configured for this deployment.')
    return invokeFunction<T>(functionName, options.body ?? {})
  }

  const response = await fetchWithSession(apiBase + path, {
    method: options.method || 'GET',
    headers: {
      'content-type': 'application/json',
      ...(options.idempotencyKey ? { 'idempotency-key': options.idempotencyKey } : {}),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  })
  const payload = await response.json().catch(() => ({})) as T & { error?: string | { message?: string } }
  if (!response.ok) {
    const message = typeof payload?.error === 'string' ? payload.error : payload?.error?.message
    throw new Error(message || 'Tikora could not complete this request.')
  }
  return payload as T
}

export async function tikoraApiBlob(path: string): Promise<Blob> {
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  if (!apiBase || !apiEnabled) throw new Error('The Tikora Media API Gateway is not enabled for this deployment.')
  const response = await fetchWithSession(apiBase + path, { method: 'GET' })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string }
    throw new Error(payload.error || 'Tikora could not download this media file.')
  }
  return response.blob()
}
