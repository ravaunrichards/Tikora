import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const YOTI_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAune8+8vPz/pQD6IzdWvX
Q66nh/RcywopCI01Wjo6i7vlH2iVOP1oCkgbObe12iMmVXKRiXgMNT6aXIGe6Ggw
dodzAmt3vT1fmrgub7Of6MgJ56ri2uH1O54DTjbnEbEcLXX13teOusZavntrkNpp
x1c8L0Ol41mRvImJeMHM6I16rLhqB/w1m7USMvof/K6GaP+VmmciZTPyZ6IsXxvB
k0ZoqWqrt2xENlg4O6LXMo7eHEiG+edm9uDpbZK1RhiCd6hyDZ/t4bBQNg4misFF
WezQSiUlPwBLRg1AJ3CNrtBzs49BZ30U7WSPUS0Gsq1lhhDtUtJUt4CdkDAfkVY6
2C6aaqKV940GcPFN7MjOeFus3VNJE3zyHVLT8DStuLMXHY+gQBGFOyxN6heZbm7a
Sl9fi7VXlDTlv1jpk4DFMQYF2fpAyomm95GavhllJnDxC2t8ebu0O23B88hPGI3K
kyLtPA8ie6UNmwNqLYpOEN/pwayYw75FcENBDxnWhoe9AgMBAAE=
-----END PUBLIC KEY-----`

function pemBytes(pem: string) {
  const base64 = pem.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g, '')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

async function verifyYotiNotification(body: Record<string, unknown>) {
  const signature = typeof body.signature === 'string' ? body.signature : ''
  const sequence = Number(body.sequence_number)
  if (!signature || !Number.isInteger(sequence) || sequence < 1) return false
  const { signature: _signature, sequence_number: _sequence, ...payload } = body
  const signed = JSON.stringify(payload).replace(/\s/g, '')
  const key = await crypto.subtle.importKey('spki', pemBytes(YOTI_PUBLIC_KEY), { name: 'RSA-PSS', hash: 'SHA-256' }, false, ['verify'])
  const sig = Uint8Array.from(atob(signature), (c) => c.charCodeAt(0))
  const saltLength = sig.length - 32 - 2
  if (saltLength < 0) return false
  return crypto.subtle.verify({ name: 'RSA-PSS', saltLength }, key, sig, new TextEncoder().encode(signed))
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceKey) return json({ error: 'Nightstream age service is not configured' }, 503)
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') return json({ error: 'Invalid request body' }, 400)

  // Provider notifications are independently authenticated with Yoti's published RSA-PSS key.
  if (typeof body.signature === 'string') {
    let signatureValid = false
    try { signatureValid = await verifyYotiNotification(body) } catch (error) {
      console.error('Nightstream Yoti signature verification failed', error)
    }
    if (!signatureValid) return json({ error: 'Invalid provider notification signature' }, 401)
    const sessionKey = typeof body.session_key === 'string' ? body.session_key : ''
    const referenceId = typeof body.reference_id === 'string' ? body.reference_id : ''
    const eventId = typeof body.id === 'string' ? body.id : ''
    const sequence = Number(body.sequence_number)
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    const expectedNotificationUrl = supabaseUrl.replace(/\/$/, '') + '/functions/v1/nightstream-age-assurance'
    if (!uuid.test(sessionKey) || !uuid.test(referenceId) || !uuid.test(eventId) || !Number.isInteger(sequence)) return json({ error: 'Incomplete provider notification' }, 400)
    if (body.notification_url !== expectedNotificationUrl) return json({ error: 'Provider notification endpoint mismatch' }, 401)
    const providerReference = sessionKey + ':' + referenceId
    const { data: current, error: lookupError } = await admin.from('nightstream_age_assurance')
      .select('user_id,provider_event_sequence').eq('provider', 'yoti').eq('provider_reference', providerReference).maybeSingle()
    if (lookupError) return json({ error: 'Age-assurance session could not be resolved' }, 503)
    if (!current) return json({ accepted: true, ignored: true })
    if (sequence <= Number(current.provider_event_sequence ?? 0)) return json({ accepted: true, duplicate: true })

    const state = typeof body.state === 'string' ? body.state : 'UNKNOWN'
    const method = typeof body.method === 'string' ? body.method : ''
    const livenessPassed = body.check_type === 'PASSIVE'
    const providerPass = state === 'COMPLETE' && method === 'DOC_SCAN' && livenessPassed
    const policyApproved =
      Deno.env.get('NIGHTSTREAM_JURISDICTION_POLICY_APPROVED') === 'true' &&
      (Deno.env.get('NIGHTSTREAM_ALLOWED_JURISDICTIONS') ?? '').split(',').map((v) => v.trim().toUpperCase()).includes('GLOBAL')
    const validityDays = Math.max(1, Math.min(365, Number(Deno.env.get('NIGHTSTREAM_AGE_VERIFICATION_VALIDITY_DAYS') ?? '365') || 365))
    const ageVerified = providerPass && policyApproved
    const status = ageVerified ? 'verified' : (state === 'FAIL' ? 'rejected' : 'review')
    const now = new Date()
    const expiresAt = ageVerified ? new Date(now.getTime() + validityDays * 86400000).toISOString() : null
    const { data: updated, error: updateError } = await admin.from('nightstream_age_assurance').update({
      status,
      jurisdiction: 'GLOBAL',
      jurisdiction_allowed: ageVerified,
      verified_at: ageVerified ? now.toISOString() : null,
      expires_at: expiresAt,
      provider_event_sequence: sequence,
      provider_event_id: eventId,
      updated_at: now.toISOString(),
    }).eq('user_id', current.user_id).eq('provider_reference', providerReference)
      .lt('provider_event_sequence', sequence).select('user_id').maybeSingle()
    if (updateError) return json({ error: 'Age-assurance result could not be recorded' }, 503)
    await admin.from('nightstream_audit_events').insert({
      actor_id: current.user_id,
      event_type: ageVerified ? 'age.verified' : 'age.result_review',
      target_type: 'account',
      target_id: current.user_id,
      metadata: { provider: 'yoti', state, method, sequence },
    })
    return json({ accepted: true, applied: Boolean(updated), status })
  }

  const authorization = request.headers.get('Authorization')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!authorization || !anonKey) return json({ error: 'Valid TIKORA sign-in required' }, 401)

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await caller.auth.getUser()
  if (authError || !auth.user) return json({ error: 'Valid TIKORA sign-in required' }, 401)

  const { data: owner, error: ownerError } = await admin.from('tikora_admins').select('user_id')
    .eq('user_id', auth.user.id).eq('role', 'super_admin').maybeSingle()
  if (ownerError) return json({ error: 'Administrator access could not be verified' }, 503)
  if (owner) return json({ allowed: true, administrator: true, reason: 'Owner administrator bypasses age assurance.' })

  const apiKey = Deno.env.get('YOTI_AGE_API_KEY')
  const sdkId = Deno.env.get('YOTI_AGE_SDK_ID')
  const appUrl = Deno.env.get('NIGHTSTREAM_APP_URL')
  if (!apiKey || !sdkId || !appUrl) return json({ error: 'Age verification provider is not configured. Access remains locked.' }, 503)
  try {
    const parsedAppUrl = new URL(appUrl)
    if (parsedAppUrl.protocol !== 'https:' && parsedAppUrl.hostname !== 'localhost') return json({ error: 'Nightstream age verification requires an HTTPS application URL' }, 503)
  } catch {
    return json({ error: 'Nightstream application URL is invalid' }, 503)
  }

  if (body.action === 'refresh-session') {
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
      return json({ error: 'Valid provider session ID required' }, 400)
    }
    const { data: stored, error: storedError } = await admin.from('nightstream_age_assurance')
      .select('provider_reference,provider_event_sequence').eq('user_id', auth.user.id).eq('provider', 'yoti').maybeSingle()
    if (storedError) return json({ error: 'Your age-assurance session could not be loaded' }, 503)
    const [storedSessionId, storedReference] = String(stored?.provider_reference ?? '').split(':')
    if (!stored || storedSessionId !== sessionId || !storedReference) return json({ error: 'Age-assurance session does not belong to this account' }, 403)

    const resultResponse = await fetch('https://age.yoti.com/api/v1/sessions/' + encodeURIComponent(sessionId) + '/result', {
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Yoti-Sdk-Id': sdkId },
    })
    const result = await resultResponse.json().catch(() => ({})) as {
      id?: string; reference_id?: string; type?: string; status?: string; method?: string; doc_scan?: { allowed?: boolean; threshold?: number; authenticity?: string; level?: string }
    }
    if (!resultResponse.ok || result.id !== sessionId || result.reference_id !== storedReference) {
      return json({ error: 'The age verification result could not be authenticated' }, 502)
    }
    const state = result.status ?? 'UNKNOWN'
    const policyApproved =
      Deno.env.get('NIGHTSTREAM_JURISDICTION_POLICY_APPROVED') === 'true' &&
      (Deno.env.get('NIGHTSTREAM_ALLOWED_JURISDICTIONS') ?? '').split(',').map((v) => v.trim().toUpperCase()).includes('GLOBAL')
    const providerPass = state === 'COMPLETE' && result.type === 'OVER' && result.method === 'DOC_SCAN' && result.doc_scan?.allowed === true && result.doc_scan.threshold === 18 && result.doc_scan.authenticity === 'AUTO' && result.doc_scan.level === 'PASSIVE'
    const validityDays = Math.max(1, Math.min(365, Number(Deno.env.get('NIGHTSTREAM_AGE_VERIFICATION_VALIDITY_DAYS') ?? '365') || 365))
    const verified = providerPass && policyApproved
    const status = verified ? 'verified' : (state === 'FAIL' ? 'rejected' : (state === 'PENDING' || state === 'IN_PROGRESS' ? 'pending' : 'review'))
    const now = new Date()
    const expiresAt = verified ? new Date(now.getTime() + validityDays * 86400000).toISOString() : null
    const { data: updated, error: updateError } = await admin.from('nightstream_age_assurance').update({
      status, jurisdiction: 'GLOBAL', jurisdiction_allowed: verified,
      verified_at: verified ? now.toISOString() : null, expires_at: expiresAt, updated_at: now.toISOString(),
    }).eq('user_id', auth.user.id).eq('provider_reference', stored.provider_reference).select('user_id').maybeSingle()
    if (updateError) return json({ error: 'Age verification result could not be recorded' }, 503)
    if (!updated) return json({ allowed: false, status: 'superseded', provider: 'yoti', reason: 'A newer age-assurance session replaced this result. Start a new verification session.' }, 409)
    return json({ allowed: verified, status, provider: 'yoti', reason: verified ? '18+ age assurance passed.' : 'Age assurance or jurisdiction approval is not complete.' })
  }

  if (body.action !== 'create-session') return json({ error: 'Unsupported age-assurance action' }, 400)
  const { data: existing, error: existingError } = await admin.from('nightstream_age_assurance')
    .select('status,jurisdiction_allowed,verified_at,expires_at').eq('user_id', auth.user.id).maybeSingle()
  if (existingError) return json({ error: 'Current age eligibility could not be checked' }, 503)
  const nowMs = Date.now()
  if (existing?.status === 'verified' && existing.jurisdiction_allowed === true &&
      Date.parse(existing.verified_at ?? '') <= nowMs && Date.parse(existing.expires_at ?? '') > nowMs) {
    return json({ allowed: true, alreadyVerified: true })
  }

  const referenceId = crypto.randomUUID()
  const notificationUrl = supabaseUrl.replace(/\/$/, '') + '/functions/v1/nightstream-age-assurance'
  const sessionBody: Record<string, unknown> = {
    type: 'OVER',
    ttl: 900,
    doc_scan: { allowed: true, threshold: 18, authenticity: 'AUTO', level: 'PASSIVE' },
    reference_id: referenceId,
    callback: { auto: true, url: appUrl.replace(/\/$/, '') + '/age-check' },
    notification_url: notificationUrl,
    cancel_url: appUrl.replace(/\/$/, '') + '/age-check/cancel',
    synchronous_checks: true,
    retry_enabled: false,
    resume_enabled: false,
  }

  const yotiResponse = await fetch('https://age.yoti.com/api/v1/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Yoti-Sdk-Id': sdkId },
    body: JSON.stringify(sessionBody),
  })
  const session = await yotiResponse.json().catch(() => ({})) as { id?: string; expires_at?: string }
  if (!yotiResponse.ok || !session.id || !session.expires_at) {
    console.error('Yoti age session creation failed', yotiResponse.status)
    return json({ error: 'The age verification provider could not start a session' }, 502)
  }

  const { error: saveError } = await admin.from('nightstream_age_assurance').upsert({
    user_id: auth.user.id,
    provider: 'yoti',
    provider_reference: session.id + ':' + referenceId,
    status: 'pending',
    jurisdiction: 'GLOBAL',
    jurisdiction_allowed: false,
    verified_at: null,
    expires_at: session.expires_at,
    provider_event_sequence: 0,
    provider_event_id: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' })
  if (saveError) return json({ error: 'Age verification session could not be saved' }, 503)

  return json({
    allowed: false,
    status: 'pending',
    provider: 'yoti',
    sessionId: session.id,
    verificationUrl: 'https://age.yoti.com?sessionId=' + encodeURIComponent(session.id) + '&sdkId=' + encodeURIComponent(sdkId),
    expiresAt: session.expires_at,
  })
})
