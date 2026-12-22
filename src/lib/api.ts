import { supabase } from './supabase'

const apiBase = String(import.meta.env.VITE_TIKORA_API_URL || '').replace(/\\/+$/, '')
const apiEnabled = import.meta.env.VITE_TIKORA_API_ENABLED === 'true'

export async function tikoraApi<T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}): Promise<T> {
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  const client = supabase

  // LiveKit tokens are already issued by a Supabase Edge Function that validates
  // the current user and checks live-room membership. Keep this credential flow
  // on the same Supabase session instead of routing it through a second
  // Render-side session validator, which can reject otherwise valid app sessions.
  if (path === '/v1/live/token') {
    // Retry token issuance once with a freshly refreshed Supabase session.
    const invoke = (accessToken: string) => client.functions.invoke<T>('livekit-token', {
      body: options.body ?? {},
      headers: { Authorization: 'Bearer ' + accessToken },
    })
    const current = await client.auth.getSession()
    if (current.error || !current.data.session?.access_token) {
      throw new Error('Tikora could not verify your session. Please sign in again.')
    }
    let result = await invoke(current.data.session.access_token)
    const status = result.error && typeof result.error === 'object'
      ? (result.error as { context?: { status?: number } }).context?.status
      : undefined
    if (result.error && status === 401) {
      const refreshed = await client.auth.refreshSession()
      if (refreshed.error || !refreshed.data.session?.access_token) {
        throw new Error('Your Tikora session expired. Sign in again before starting LIVE.')
      }
      result = await invoke(refreshed.data.session.access_token)
    }
    if (result.error) throw new Error(result.error.message)
    return result.data as T
  }

  if (!apiBase || !apiEnabled) {
    // Preserve existing production deployments until their gateway cutover is enabled.
    if (path === '/v1/commerce/coin-packages') {
      const { data, error } = await client.from('wallet_topup_packages')
        .select('id, label, coins, amount, currency_code')
        .eq('active', true).order('display_order', { ascending: true })
      if (error) throw new Error(error.message)
      return (data ?? []) as T
    }
    const edgeFunctions: Record<string, string> = {
      '/v1/meetwave': 'meetwave-api',
      '/v1/commerce/checkout/orders': 'paypal-create-order',
      '/v1/commerce/checkout/capture': 'paypal-capture-order',
      '/v1/commerce/paypal/public-config': 'paypal-public-config',
      '/v1/commerce/paypal/sandbox-wallet': 'paypal-sandbox-wallet',
    }
    const functionName = edgeFunctions[path]
    if (!functionName) throw new Error('Tikora API Gateway is not configured for this deployment.')
    const { data, error } = await client.functions.invoke(functionName, { body: options.body ?? {} })
    if (error) throw new Error(error.message)
    return data as T
  }
  const { data, error } = await client.auth.getSession()
  if (error || !data.session?.access_token) throw new Error('Please sign in again to continue.')
  const response = await fetch(apiBase + path, {
    method: options.method || 'GET',
    headers: {
      authorization: 'Bearer ' + data.session.access_token,
      'content-type': 'application/json',
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  })
  const payload = await response.json().catch(() => ({})) as T & { error?: string }
  if (!response.ok) throw new Error(payload?.error || 'Tikora could not complete this request.')
  return payload as T
}

export async function tikoraApiBlob(path: string): Promise<Blob> {
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  const client = supabase
  if (!apiBase || !apiEnabled) throw new Error('The Tikora Media API Gateway is not enabled for this deployment.')
  const { data, error } = await client.auth.getSession()
  if (error || !data.session?.access_token) throw new Error('Please sign in again to continue.')
  const response = await fetch(apiBase + path, {
    method: 'GET',
    headers: { authorization: 'Bearer ' + data.session.access_token },
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string }
    throw new Error(payload.error || 'Tikora could not download this media file.')
  }
  return response.blob()
}
