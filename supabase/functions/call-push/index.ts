import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

let cachedFirebaseToken: string | null = null
let cachedFirebaseTokenExpiry = 0

function response(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function allowedPushEndpoint(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    return host === 'fcm.googleapis.com' ||
      host === 'web.push.apple.com' ||
      host.endsWith('.push.services.mozilla.com') ||
      host.endsWith('.notify.windows.com') ||
      host.endsWith('.push.apple.com')
  } catch {
    return false
  }
}

function getVapidConfig() {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')?.trim()
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')?.trim()
  const subject = Deno.env.get('VAPID_SUBJECT')?.trim()
  if (!publicKey || !privateKey || !subject) return null
  return { publicKey, privateKey, subject }
}

type FirebaseServiceAccount = {
  project_id: string
  client_email: string
  private_key: string
}

function getFirebaseServiceAccount(): FirebaseServiceAccount | null {
  const raw = Deno.env.get('FCM_SERVICE_ACCOUNT_JSON')?.trim()
  if (!raw) return null
  const account = JSON.parse(raw) as FirebaseServiceAccount
  if (!account.project_id || !account.client_email || !account.private_key) {
    throw new Error('FCM service account secret is missing project_id, client_email or private_key.')
  }
  return account
}

function base64Url(value: string | Uint8Array) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

async function getFirebaseAccessToken(account: FirebaseServiceAccount) {
  if (cachedFirebaseToken && Date.now() < cachedFirebaseTokenExpiry - 60_000) return cachedFirebaseToken
  const now = Math.floor(Date.now() / 1000)
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = base64Url(JSON.stringify({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }))
  const unsigned = header + '.' + claim
  const pem = account.private_key.replace(/\\n/g, '\n')
  const encoded = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '')
  const der = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  )
  const assertion = unsigned + '.' + base64Url(new Uint8Array(signature))
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  const tokenPayload = await tokenResponse.json().catch(() => ({}))
  if (!tokenResponse.ok || !tokenPayload.access_token) {
    throw new Error('Google OAuth could not authorize Firebase Cloud Messaging.')
  }
  cachedFirebaseToken = tokenPayload.access_token
  cachedFirebaseTokenExpiry = Date.now() + Number(tokenPayload.expires_in ?? 3600) * 1000
  return cachedFirebaseToken
}

async function sendFirebaseCallNotification(
  account: FirebaseServiceAccount,
  deviceToken: string,
  payload: { type?: string; callId: string; callType?: string; callerName?: string },
) {
  const accessToken = await getFirebaseAccessToken(account)
  const sendResponse = await fetch(
    'https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(account.project_id) + '/messages:send',
    {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token: deviceToken,
          data: {
            type: payload.type ?? 'incoming_call',
            callId: payload.callId,
            callType: payload.callType ?? '',
            callerName: payload.callerName ?? '',
          },
          android: { priority: 'HIGH', ttl: '45s' },
        },
      }),
    },
  )
  const result = await sendResponse.json().catch(() => ({}))
  const errorStatus = result?.error?.status
  if (!sendResponse.ok) {
    if (sendResponse.status === 404 || errorStatus === 'UNREGISTERED' || errorStatus === 'NOT_FOUND') {
      return { stale: true }
    }
    throw new Error('Firebase Cloud Messaging rejected a call notification (' + (errorStatus || sendResponse.status) + ').')
  }
  return { stale: false }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return response({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization')
  if (!authorization) return response({ error: 'Authorization required' }, 401)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceRoleKey) return response({ error: 'Call notification service is not configured' }, 503)

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await userClient.auth.getUser()
  if (authError || !auth.user) return response({ error: 'Invalid session' }, 401)

  let body: {
    action?: string
    callId?: string
    endpoint?: string
    token?: string
    subscription?: { endpoint?: string; expirationTime?: number | null; keys?: { p256dh?: string; auth?: string } }
    userAgent?: string
  }
  try { body = await request.json() } catch { return response({ error: 'Invalid JSON body' }, 400) }

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  if (body.action === 'register_web') {
    const vapid = getVapidConfig()
    if (!vapid) return response({ error: 'Browser push credentials have not been configured by the TIKORA administrator.' }, 503)
    try { webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey) } catch {
      return response({ error: 'The browser push VAPID credentials are invalid.' }, 503)
    }
    const subscription = body.subscription
    if (!subscription?.endpoint || !allowedPushEndpoint(subscription.endpoint) ||
      !subscription.keys?.p256dh || !subscription.keys?.auth) {
      return response({ error: 'Invalid browser push subscription.' }, 400)
    }
    const { data: existing, error: existingError } = await admin.from('tikora_call_push_subscriptions')
      .select('user_id,p256dh,auth_key').eq('endpoint', subscription.endpoint).maybeSingle()
    if (existingError) return response({ error: 'The browser push endpoint could not be verified.' }, 503)
    if (existing && existing.user_id !== auth.user.id &&
      (existing.p256dh !== subscription.keys.p256dh || existing.auth_key !== subscription.keys.auth)) {
      return response({ error: 'This browser push endpoint belongs to another device registration.' }, 409)
    }
    const { error } = await admin.from('tikora_call_push_subscriptions').upsert({
      user_id: auth.user.id,
      platform: 'web',
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth_key: subscription.keys.auth,
      fcm_token: null,
      user_agent: typeof body.userAgent === 'string' ? body.userAgent.slice(0, 500) : null,
      last_seen_at: new Date().toISOString(),
    }, { onConflict: 'endpoint' })
    if (error) {
      console.error('[call-push] Web subscription registration failed:', error.message)
      return response({ error: 'The browser push subscription could not be saved.' }, 503)
    }
    return response({ registered: true, platform: 'web' })
  }

  if (body.action === 'unregister_web') {
    if (!body.endpoint || !allowedPushEndpoint(body.endpoint)) return response({ error: 'Invalid browser push endpoint.' }, 400)
    const { error } = await admin.from('tikora_call_push_subscriptions')
      .delete().eq('user_id', auth.user.id).eq('endpoint', body.endpoint)
    if (error) return response({ error: 'The browser push subscription could not be removed.' }, 503)
    return response({ unregistered: true })
  }

  if (body.action === 'register_android') {
    if (typeof body.token !== 'string' || body.token.length < 80 || body.token.length > 4096) {
      return response({ error: 'Invalid Android Firebase device token.' }, 400)
    }
    try {
      if (!getFirebaseServiceAccount()) return response({ error: 'Native Android call notifications are not configured by the TIKORA administrator.' }, 503)
    } catch {
      return response({ error: 'The Firebase service-account secret is invalid.' }, 503)
    }
    const { error } = await admin.from('tikora_call_push_subscriptions').upsert({
      user_id: auth.user.id,
      platform: 'android',
      endpoint: null,
      p256dh: null,
      auth_key: null,
      fcm_token: body.token,
      user_agent: typeof body.userAgent === 'string' ? body.userAgent.slice(0, 500) : 'TIKORA Android',
      last_seen_at: new Date().toISOString(),
    }, { onConflict: 'fcm_token' })
    if (error) {
      console.error('[call-push] Android token registration failed:', error.message)
      return response({ error: 'The Android call notification token could not be saved.' }, 503)
    }
    return response({ registered: true, platform: 'android' })
  }

  if (body.action === 'unregister_android') {
    if (typeof body.token !== 'string' || body.token.length < 80 || body.token.length > 4096) {
      return response({ error: 'Invalid Android Firebase device token.' }, 400)
    }
    const { error } = await admin.from('tikora_call_push_subscriptions')
      .delete().eq('user_id', auth.user.id).eq('fcm_token', body.token)
    if (error) return response({ error: 'The Android call notification token could not be removed.' }, 503)
    return response({ unregistered: true })
  }

  if (body.action === 'cancel') {
    if (!body.callId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(body.callId)) {
      return response({ error: 'A valid call ID is required.' }, 400)
    }
    const { data: call, error: callError } = await admin.from('tikora_calls')
      .select('id,caller_id,callee_id,status')
      .eq('id', body.callId).maybeSingle()
    if (callError || !call) return response({ error: 'Call not found.' }, 404)
    if (auth.user.id !== call.caller_id && auth.user.id !== call.callee_id) {
      return response({ error: 'Only a call participant may cancel its notifications.' }, 403)
    }
    if (call.status === 'ringing') {
      return response({ error: 'The call is still active; update its call state before cancelling alerts.' }, 409)
    }

    const { data: devices, error: devicesError } = await admin.from('tikora_call_push_subscriptions')
      .select('id,platform,endpoint,p256dh,auth_key,fcm_token')
      .eq('user_id', call.callee_id)
    if (devicesError) return response({ error: 'Registered call devices could not be loaded.' }, 503)

    let sent = 0
    let failed = 0
    let staleRemoved = 0
    const webDevices = (devices ?? []).filter((device) => device.platform === 'web')
    const androidDevices = (devices ?? []).filter((device) => device.platform === 'android')

    if (webDevices.length) {
      const vapid = getVapidConfig()
      if (!vapid) failed += webDevices.length
      else {
        let vapidReady = true
        try { webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey) } catch { vapidReady = false }
        if (!vapidReady) failed += webDevices.length
        else {
        const stale: string[] = []
        for (const device of webDevices) {
          try {
            await webpush.sendNotification({
              endpoint: device.endpoint,
              keys: { p256dh: device.p256dh, auth: device.auth_key },
            }, JSON.stringify({ type: 'call_cancelled', callId: call.id }), { TTL: 45, urgency: 'high' })
            sent += 1
          } catch (error) {
            failed += 1
            const statusCode = (error as { statusCode?: number })?.statusCode
            if (statusCode === 404 || statusCode === 410) stale.push(device.id)
          }
        }
        if (stale.length) {
          const { error } = await admin.from('tikora_call_push_subscriptions').delete().in('id', stale)
          if (!error) staleRemoved += stale.length
        }
        }
      }
    }

    if (androidDevices.length) {
      let account: FirebaseServiceAccount | null = null
      try { account = getFirebaseServiceAccount() } catch { account = null }
      if (!account) failed += androidDevices.length
      else {
        const stale: string[] = []
        for (const device of androidDevices) {
          try {
            const result = await sendFirebaseCallNotification(account, device.fcm_token, {
              type: 'call_cancelled',
              callId: call.id,
            })
            if (result.stale) stale.push(device.id)
            else sent += 1
          } catch {
            failed += 1
          }
        }
        if (stale.length) {
          const { error } = await admin.from('tikora_call_push_subscriptions').delete().in('id', stale)
          if (!error) staleRemoved += stale.length
        }
      }
    }
    return response({ cancelled: true, sent, failed, staleRemoved })
  }

  if (body.action === 'dispatch') {
    if (!body.callId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(body.callId)) {
      return response({ error: 'A valid call ID is required.' }, 400)
    }
    const { data: call, error: callError } = await admin.from('tikora_calls')
      .select('id,caller_id,callee_id,call_type,status')
      .eq('id', body.callId).maybeSingle()
    if (callError || !call) return response({ error: 'Call not found.' }, 404)
    if (call.caller_id !== auth.user.id) return response({ error: 'Only the caller may dispatch this invitation.' }, 403)
    if (call.status !== 'ringing') return response({ error: 'This call is no longer ringing.' }, 409)

    const [{ data: devices, error: devicesError }, { data: profile }] = await Promise.all([
      admin.from('tikora_call_push_subscriptions')
        .select('id,platform,endpoint,p256dh,auth_key,fcm_token')
        .eq('user_id', call.callee_id),
      admin.from('profiles').select('display_name,username').eq('id', call.caller_id).maybeSingle(),
    ])
    if (devicesError) return response({ error: 'Registered call devices could not be loaded.' }, 503)
    const callerName = profile?.display_name || profile?.username || 'A TIKORA user'
    const payload = { callId: call.id, callType: call.call_type, callerName }
    let sent = 0
    let failed = 0
    let staleRemoved = 0

    const webDevices = (devices ?? []).filter((device) => device.platform === 'web')
    const androidDevices = (devices ?? []).filter((device) => device.platform === 'android')

    if (webDevices.length) {
      const vapid = getVapidConfig()
      if (!vapid) {
        failed += webDevices.length
      } else {
        let vapidReady = true
        try { webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey) } catch { vapidReady = false }
        if (!vapidReady) failed += webDevices.length
        else {
        const stale: string[] = []
        for (const device of webDevices) {
          try {
            await webpush.sendNotification({
              endpoint: device.endpoint,
              keys: { p256dh: device.p256dh, auth: device.auth_key },
            }, JSON.stringify({ type: 'incoming_call', ...payload }), { TTL: 45, urgency: 'high' })
            sent += 1
          } catch (error) {
            failed += 1
            const statusCode = (error as { statusCode?: number })?.statusCode
            if (statusCode === 404 || statusCode === 410) stale.push(device.id)
            else console.error('[call-push] Web delivery failed:', statusCode ?? 'unknown status')
          }
        }
        if (stale.length) {
          const { error } = await admin.from('tikora_call_push_subscriptions').delete().in('id', stale)
          if (!error) staleRemoved += stale.length
        }
        }
      }
    }

    if (androidDevices.length) {
      let account: FirebaseServiceAccount | null = null
      try { account = getFirebaseServiceAccount() } catch { account = null }
      if (!account) {
        failed += androidDevices.length
      } else {
        const stale: string[] = []
        for (const device of androidDevices) {
          try {
            const result = await sendFirebaseCallNotification(account, device.fcm_token, payload)
            if (result.stale) stale.push(device.id)
            else sent += 1
          } catch (error) {
            failed += 1
            console.error('[call-push] Android delivery failed:', error instanceof Error ? error.message : 'unknown error')
          }
        }
        if (stale.length) {
          const { error } = await admin.from('tikora_call_push_subscriptions').delete().in('id', stale)
          if (!error) staleRemoved += stale.length
        }
      }
    }

    return response({ dispatched: true, sent, failed, staleRemoved })
  }

  return response({ error: 'Unsupported call notification action.' }, 400)
})
