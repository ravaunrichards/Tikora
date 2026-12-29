import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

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
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth_key: subscription.keys.auth,
      user_agent: typeof body.userAgent === 'string' ? body.userAgent.slice(0, 500) : null,
      last_seen_at: new Date().toISOString(),
    }, { onConflict: 'endpoint' })
    if (error) {
      console.error('[call-push] Subscription registration failed:', error.message)
      return response({ error: 'The browser push subscription could not be saved.' }, 503)
    }
    return response({ registered: true })
  }

  if (body.action === 'unregister_web') {
    if (!body.endpoint || !allowedPushEndpoint(body.endpoint)) return response({ error: 'Invalid browser push endpoint.' }, 400)
    const { error } = await admin.from('tikora_call_push_subscriptions')
      .delete().eq('user_id', auth.user.id).eq('endpoint', body.endpoint)
    if (error) return response({ error: 'The browser push subscription could not be removed.' }, 503)
    return response({ unregistered: true })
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

    const vapid = getVapidConfig()
    if (!vapid) return response({ error: 'Browser push credentials have not been configured by the TIKORA administrator.' }, 503)
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)

    const [{ data: devices, error: devicesError }, { data: profile }] = await Promise.all([
      admin.from('tikora_call_push_subscriptions')
        .select('id,endpoint,p256dh,auth_key')
        .eq('user_id', call.callee_id),
      admin.from('profiles').select('display_name,username').eq('id', call.caller_id).maybeSingle(),
    ])
    if (devicesError) return response({ error: 'Registered call devices could not be loaded.' }, 503)
    const callerName = profile?.display_name || profile?.username || 'A TIKORA user'
    const payload = JSON.stringify({
      type: 'incoming_call',
      callId: call.id,
      callType: call.call_type,
      callerName,
    })
    let sent = 0
    let failed = 0
    const stale: string[] = []
    for (const device of devices ?? []) {
      try {
        await webpush.sendNotification({
          endpoint: device.endpoint,
          keys: { p256dh: device.p256dh, auth: device.auth_key },
        }, payload, { TTL: 45, urgency: 'high' })
        sent += 1
      } catch (error) {
        failed += 1
        const statusCode = (error as { statusCode?: number })?.statusCode
        if (statusCode === 404 || statusCode === 410) stale.push(device.id)
        else console.error('[call-push] Delivery failed:', statusCode ?? 'unknown status')
      }
    }
    if (stale.length) await admin.from('tikora_call_push_subscriptions').delete().in('id', stale)
    return response({ dispatched: true, sent, failed, staleRemoved: stale.length })
  }

  return response({ error: 'Unsupported call notification action.' }, 400)
})
