import { supabase } from './supabase'

const apiBase = String(import.meta.env.VITE_TIKORA_API_URL || '').replace(/\/+$/, '')

export async function tikoraApi<T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}): Promise<T> {
  if (!apiBase) throw new Error('Tikora API Gateway is not configured for this deployment.')
  if (!supabase) throw new Error('Tikora authentication is unavailable. Please try again after the app reconnects.')
  const { data, error } = await supabase.auth.getSession()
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
