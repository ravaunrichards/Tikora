import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' },
  })
}

async function readJsonBody(request: Request, maxBytes: number) {
  if ((request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase() !== 'application/json') throw new Error('JSON content type required')
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > maxBytes) throw new Error('Request body too large')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Request body missing')
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) { await reader.cancel(); throw new Error('Request body too large') }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('JSON object required')
  return parsed as { assetId?: unknown; action?: unknown; expiresIn?: unknown }
}

Deno.serve(async (request: Request) => {
  const requestStartedAt = performance.now()
  const respond = (body: Record<string, unknown>, status = 200) => {
    const response = json(body, status)
    const headers = new Headers(response.headers)
    const duration = Math.max(0, performance.now() - requestStartedAt).toFixed(1)
    headers.set('Server-Timing', 'app;dur=' + duration)
    headers.set('X-Response-Time-ms', duration)
    return new Response(response.body, { status: response.status, headers })
  }
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authentication required.' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Audio access service is not configured.' }, 503)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ error: 'Invalid or expired Tikora session.' }, 401)

  let body: { assetId?: unknown; action?: unknown; expiresIn?: unknown }
  try { body = await readJsonBody(request, 4096) } catch { return json({ error: 'Invalid or oversized JSON body.' }, 400) }
  const assetId = typeof body.assetId === 'string' ? body.assetId.trim() : ''
  const action = body.action === 'download' ? 'download' : body.action === 'preview' ? 'preview' : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId) || !action) {
    return json({ error: 'A valid audio asset ID and access action are required.' }, 400)
  }
  const requestedExpiry = Number(body.expiresIn ?? (action === 'preview' ? 120 : 300))
  const expiresIn = Number.isInteger(requestedExpiry) ? Math.max(30, Math.min(requestedExpiry, 600)) : 120

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const ratePolicy = action === 'download' ? { max: 20, window: 60 } : { max: 60, window: 60 }
  const { data: rateState, error: rateError } = await admin.rpc('consume_audio_rate_limit', { p_actor_id: authData.user.id, p_action: 'asset_access_' + action, p_max_requests: ratePolicy.max, p_window_seconds: ratePolicy.window })
  if (rateError) { console.error('[audio-asset-access] Rate limiter unavailable'); return json({ error: 'Audio security controls are temporarily unavailable.' }, 503) }
  if (!rateState?.allowed) return new Response(JSON.stringify({ error: 'Audio access rate limit exceeded.' }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Retry-After': String(rateState.retry_after_seconds ?? ratePolicy.window), 'X-Content-Type-Options': 'nosniff' } })
  const { data: asset, error: assetError } = await admin
    .from('audio_assets')
    .select('id,storage_path,sha256,is_active,availability_status,verification_status,current_version_id')
    .eq('id', assetId)
    .maybeSingle()
  if (assetError) {
    console.error('[audio-asset-access] Catalogue lookup failed:', assetError.message)
    return json({ error: 'Could not verify audio asset availability.' }, 503)
  }
  if (!asset || !asset.is_active || asset.availability_status !== 'available' || asset.verification_status !== 'verified' || !asset.current_version_id) {
    return json({ error: 'Audio asset is not available.' }, 404)
  }

  const { data: version, error: versionError } = await admin
    .from('audio_asset_versions')
    .select('id,asset_id,storage_path,sha256,verification_status,verified_at')
    .eq('id', asset.current_version_id)
    .eq('asset_id', asset.id)
    .maybeSingle()
  if (versionError || !version || version.verification_status !== 'verified' || !version.verified_at ||
      version.storage_path !== asset.storage_path || version.sha256 !== asset.sha256) {
    return json({ error: 'Audio asset version failed integrity verification.' }, 409)
  }

  const { data: malwareScan, error: malwareError } = await admin
    .from('audio_asset_malware_scans')
    .select('id')
    .eq('version_id', version.id)
    .eq('sha256', version.sha256)
    .eq('status', 'clean')
    .limit(1)
    .maybeSingle()
  if (malwareError || !malwareScan) return json({ error: 'Audio asset has not passed malware scanning.' }, 403)

  const { data: licence, error: licenceError } = await admin
    .from('audio_asset_licences')
    .select('id')
    .eq('asset_id', asset.id)
    .eq('version_id', version.id)
    .eq('review_status', 'verified')
    .eq('commercial_use_allowed', true)
    .eq('redistribution_allowed', true)
    .not('verified_at', 'is', null)
    .limit(1)
    .maybeSingle()
  if (licenceError || !licence) return json({ error: 'Audio asset licence is not approved for distribution.' }, 403)

  // Use the caller's JWT for Storage signing so the private-bucket RLS policy is enforced.
  const { data: signed, error: signedError } = await userClient.storage
    .from('tikora-audio')
    .createSignedUrl(asset.storage_path, expiresIn)
  if (signedError || !signed?.signedUrl) {
    console.error('[audio-asset-access] Storage signing denied:', signedError?.message ?? 'No URL returned')
    return json({ error: 'Audio asset access was denied by storage policy.' }, 403)
  }

  const { error: auditError } = await admin.from('audio_asset_download_events').insert({
    asset_id: asset.id,
    version_id: version.id,
    user_id: authData.user.id,
    event_type: action === 'preview' ? 'preview_url_issued' : 'download_url_issued',
    outcome: 'success',
    metadata: { expires_in_seconds: expiresIn },
  })
  if (auditError) {
    console.error('[audio-asset-access] Audit write failed:', auditError.message)
    return json({ error: 'Could not record the audio access event.' }, 503)
  }

  return json({ url: signed.signedUrl, expiresIn, assetId: asset.id, versionId: version.id })
})
