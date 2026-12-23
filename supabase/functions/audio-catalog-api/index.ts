import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const BUCKET = 'tikora-audio'
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
const MIME_EXT: Record<string, string> = {
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/ogg': 'ogg',
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/flac': 'flac',
  'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
}
const PUBLIC_ASSET_FIELDS = 'id,title,description,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,categories,tags,attribution_required,created_at,updated_at'

function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' },
  })
}
function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
function textField(value: unknown, max: number, required = false): string | null {
  if (typeof value !== 'string') return required ? null : ''
  const v = value.trim()
  if ((required && !v) || v.length > max) return null
  return v
}
function positiveInt(value: unknown, max: number): number | null {
  const n = Number(value)
  return Number.isSafeInteger(n) && n > 0 && n <= max ? n : null
}
function safeUrl(value: unknown): string | null {
  const v = textField(value, 2048, true)
  if (!v) return null
  try { const u = new URL(v); return u.protocol === 'https:' ? u.toString() : null } catch { return null }
}
function mimeExtension(mime: string) { return MIME_EXT[mime] ?? null }
function audioSignatureMatches(mime: string, bytes: Uint8Array): boolean {
  const ascii = (start: number, value: string) => bytes.length >= start + value.length && value.split('').every((c, i) => bytes[start + i] === c.charCodeAt(0))
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return ascii(0, 'RIFF') && ascii(8, 'WAVE')
  if (mime === 'audio/ogg') return ascii(0, 'OggS')
  if (mime === 'audio/flac') return ascii(0, 'fLaC')
  if (mime === 'audio/mp4' || mime === 'audio/x-m4a') return ascii(4, 'ftyp')
  if (mime === 'audio/aac') return bytes.length > 2 && bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') return ascii(0, 'ID3') || (bytes.length > 1 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  return false
}

async function readJsonBody(request: Request, maxBytes: number): Promise<Record<string, unknown>> {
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
  return parsed as Record<string, unknown>
}
function ratePolicy(action: string) {
  if (action === 'upload_init' || action === 'upload_complete' || action === 'admin_malware_rescan') return { max: 5, window: 3600 }
  if (action === 'preferences_set') return { max: 30, window: 60 }
  if (action.startsWith('admin_')) return { max: 60, window: 60 }
  return { max: 120, window: 60 }
}
type AudioMalwareScanResult = { status: 'clean' | 'infected' | 'not_scanned'; scanner: string; reportSha256: string | null }
async function scanUploadedAudio(bytes: ArrayBuffer, mime: string, digest: string): Promise<AudioMalwareScanResult> {
  const endpoint = Deno.env.get('AUDIO_MALWARE_SCAN_URL') ?? ''
  const token = Deno.env.get('AUDIO_MALWARE_SCAN_TOKEN') ?? ''
  if (!endpoint || !token) return { status: 'not_scanned' as const, scanner: 'not-configured', reportSha256: null }
  const scannerUrl = new URL(endpoint)
  if (scannerUrl.protocol !== 'https:' || scannerUrl.username || scannerUrl.password) throw new Error('Malware scanner endpoint must use HTTPS without embedded credentials')
  const response = await fetch(scannerUrl, { method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': mime, 'X-Content-SHA256': digest }, body: bytes, signal: AbortSignal.timeout(15000), redirect: 'error' })
  if (!response.ok) throw new Error('Malware scanner returned HTTP ' + response.status)
  const result: unknown = await response.json()
  if (!result || typeof result !== 'object' || !('status' in result)) throw new Error('Malformed malware scanner response')
  const status = (result as { status?: unknown }).status
  if (status !== 'clean' && status !== 'infected') throw new Error('Malware scanner did not return a definitive result')
  const reportSha256 = (result as { reportSha256?: unknown }).reportSha256
  return { status: status as 'clean' | 'infected', scanner: (Deno.env.get('AUDIO_MALWARE_SCAN_NAME') ?? 'configured-scanner').slice(0, 80), reportSha256: typeof reportSha256 === 'string' && /^[a-f0-9]{64}$/.test(reportSha256) ? reportSha256 : null }
}

Deno.serve(async (request: Request) => {
  const requestStartedAt = performance.now()
  const respond = (body: Record<string, unknown>, status = 200) => {
    const response = reply(body, status)
    const headers = new Headers(response.headers)
    const duration = Math.max(0, performance.now() - requestStartedAt).toFixed(1)
    headers.set('Server-Timing', 'app;dur=' + duration)
    headers.set('X-Response-Time-ms', duration)
    return new Response(response.body, { status: response.status, headers })
  }
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return reply({ error: 'Authentication required.' }, 401)
  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!url || !anon || !serviceKey) return reply({ error: 'Audio backend is not configured.' }, 503)

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await userClient.auth.getUser()
  if (authError || !auth.user) return reply({ error: 'Invalid or expired Tikora session.' }, 401)
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  let body: Record<string, unknown>
  try { body = await readJsonBody(request, 16 * 1024) } catch { return reply({ error: 'A valid, bounded JSON request body is required.' }, 400) }
  const action = textField(body.action, 40, true)
  if (!action) return reply({ error: 'An action is required.' }, 400)
  const policy = ratePolicy(action)
  const { data: rateState, error: rateError } = await admin.rpc('consume_audio_rate_limit', { p_actor_id: auth.user.id, p_action: action, p_max_requests: policy.max, p_window_seconds: policy.window })
  if (rateError) { console.error('[audio-catalog-api] Rate limiter unavailable'); return reply({ error: 'Audio security controls are temporarily unavailable.' }, 503) }
  if (!rateState?.allowed) return new Response(JSON.stringify({ error: 'Audio API rate limit exceeded.' }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Retry-After': String(rateState.retry_after_seconds ?? policy.window), 'X-Content-Type-Options': 'nosniff' } })

  const requireAdmin = async () => {
    const { data, error } = await userClient.rpc('is_tikora_admin')
    return !error && data === true
  }

  try {
    if (action === 'categories') {
      const { data, error } = await userClient.from('audio_asset_categories')
        .select('category_id,display_name,description,sort_order').eq('is_enabled', true).order('sort_order')
      if (error) throw error
      return reply({ categories: data ?? [] })
    }

    if (action === 'search') {
      const query = textField(body.query, 80) ?? ''
      const category = textField(body.category, 48) ?? ''
      const limit = Math.min(50, positiveInt(body.limit ?? 20, 50) ?? 20)
      const offsetValue = body.offset === undefined ? 0 : Number(body.offset)
      const offset = Number.isSafeInteger(offsetValue) && offsetValue >= 0 ? Math.min(500, offsetValue) : 0
      if (category && !/^[a-z0-9_]{2,48}$/.test(category)) return reply({ error: 'Invalid category.' }, 400)
      let q = userClient.from('audio_assets').select(PUBLIC_ASSET_FIELDS, { count: 'exact' })
        .eq('is_active', true).eq('availability_status', 'available').eq('verification_status', 'verified')
      if (category) q = q.contains('categories', [category])
      if (query) q = q.ilike('title', `%${query.replace(/[\\%_]/g, '\\$&')}%`)
      const { data, error, count } = await q.order('title').range(offset, offset + limit - 1)
      if (error) throw error
      return reply({ assets: data ?? [], total: count ?? 0, limit, offset })
    }

    if (action === 'metadata' || action === 'availability') {
      const assetId = body.assetId
      if (!isUuid(assetId)) return reply({ error: 'A valid audio asset ID is required.' }, 400)
      const { data: rawAsset, error } = await userClient.from('audio_assets')
        .select(PUBLIC_ASSET_FIELDS + ',availability_status,is_active,verification_status,current_version_id')
        .eq('id', assetId).maybeSingle()
      if (error) throw error
      const data = rawAsset as unknown as {
        is_active: boolean
        availability_status: string
        verification_status: string
        current_version_id: string | null
        [key: string]: unknown
      } | null
      if (!data || !data.is_active || data.availability_status !== 'available' || data.verification_status !== 'verified' || !data.current_version_id) {
        return reply({ available: false, error: 'Audio asset is not available.' }, 404)
      }
      const { data: version, error: versionError } = await userClient.from('audio_asset_versions')
        .select('id,version_number,sha256,file_size_bytes,duration_ms,sample_rate_hz,channels,verification_status')
        .eq('id', data.current_version_id).eq('asset_id', assetId).maybeSingle()
      if (versionError) throw versionError
      if (!version || version.verification_status !== 'verified') return reply({ available: false }, 404)
      const { data: malwareScan, error: malwareError } = await admin.from('audio_asset_malware_scans').select('id').eq('version_id', version.id).eq('sha256', version.sha256).eq('status', 'clean').limit(1).maybeSingle()
      if (malwareError) throw malwareError
      if (!malwareScan) return reply({ available: false, error: 'Audio asset has not passed malware scanning.' }, 404)
      const { data: licence, error: licenceError } = await userClient.from('audio_asset_licences')
        .select('licence_name,licence_version,licence_url,attribution_required,attribution_text,copyright_owner')
        .eq('asset_id', assetId).eq('version_id', data.current_version_id).eq('review_status', 'verified')
        .eq('commercial_use_allowed', true).eq('redistribution_allowed', true).order('verified_at', { ascending: false }).limit(1).maybeSingle()
      if (licenceError) throw licenceError
      if (!licence) return reply({ available: false, error: 'Audio licence is not approved for distribution.' }, 404)
      return reply({ available: true, asset: data, version, licence })
    }

    if (action === 'preferences_get') {
      const { data, error } = await userClient.from('audio_asset_preferences')
        .select('category,asset_id,enabled,updated_at').eq('user_id', auth.user.id).order('category')
      if (error) throw error
      return reply({ preferences: data ?? [] })
    }

    if (action === 'preferences_set') {
      const category = textField(body.category, 48, true)
      const assetId = body.assetId === null ? null : body.assetId
      const enabled = body.enabled === undefined ? true : body.enabled
      if (!category || !/^[a-z0-9_]{2,48}$/.test(category) || (assetId !== null && !isUuid(assetId)) || typeof enabled !== 'boolean') {
        return reply({ error: 'Invalid preference fields.' }, 400)
      }
      const { data: categoryRow, error: categoryError } = await userClient.from('audio_asset_categories')
        .select('category_id').eq('category_id', category).eq('is_enabled', true).maybeSingle()
      if (categoryError) throw categoryError
      if (!categoryRow) return reply({ error: 'Audio category is unknown or disabled.' }, 400)
      if (assetId) {
        const { data: selectedAsset, error: selectedAssetError } = await userClient.from('audio_assets')
          .select('id,categories,is_active,availability_status,verification_status,current_version_id')
          .eq('id', assetId).maybeSingle()
        if (selectedAssetError) throw selectedAssetError
        if (!selectedAsset || !selectedAsset.is_active || selectedAsset.availability_status !== 'available' ||
            selectedAsset.verification_status !== 'verified' || !selectedAsset.categories.includes(category)) {
          return reply({ error: 'Selected sound is not available for this category.' }, 400)
        }
        const { data: malwareScan, error: malwareError } = await admin.from('audio_asset_malware_scans').select('id').eq('version_id', selectedAsset.current_version_id).eq('status', 'clean').maybeSingle()
        if (malwareError) throw malwareError
        if (!malwareScan) return reply({ error: 'Selected sound has not passed malware scanning.' }, 400)
      }
      const { data, error } = await userClient.from('audio_asset_preferences').upsert({
        user_id: auth.user.id, category, asset_id: assetId, enabled, updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,category' }).select('category,asset_id,enabled,updated_at').single()
      if (error) throw error
      return reply({ preference: data })
    }

    if (action === 'upload_init') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const mime = textField(body.mimeType, 40, true)
      const ext = mime ? mimeExtension(mime) : null
      const assetId = body.assetId === undefined ? crypto.randomUUID() : body.assetId
      if (!ext || !isUuid(assetId)) return reply({ error: 'Valid audio MIME type and asset ID are required.' }, 400)
      let versionNumber = 1
      if (body.assetId !== undefined) {
        const { data: asset, error } = await admin.from('audio_assets').select('id').eq('id', assetId).maybeSingle()
        if (error) throw error
        if (!asset) return reply({ error: 'Existing audio asset was not found.' }, 404)
        const { data: versions, error: versionError } = await admin.from('audio_asset_versions')
          .select('version_number').eq('asset_id', assetId).order('version_number', { ascending: false }).limit(1)
        if (versionError) throw versionError
        versionNumber = (versions?.[0]?.version_number ?? 0) + 1
      }
      const uploadId = crypto.randomUUID()
      const path = `assets/${assetId}/${uploadId}.audio`
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
      const { error: sessionError } = await admin.from('audio_asset_upload_sessions').insert({
        upload_id: uploadId, asset_id: assetId, version_number: versionNumber,
        object_path: path, mime_type: mime, created_by: auth.user.id, expires_at: expiresAt,
      })
      if (sessionError) throw sessionError
      const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: false })
      if (error || !data?.token || !data?.signedUrl) {
        await admin.from('audio_asset_upload_sessions').delete().eq('upload_id', uploadId)
        console.error('[audio-catalog-api] Signed upload URL failed:', error?.message)
        return reply({ error: 'Could not create a secure upload session. Confirm the private audio bucket exists.' }, 503)
      }
      return reply({ uploadId, assetId, versionNumber, path, token: data.token, expiresInSeconds: 7200 }, 201)
    }

    if (action === 'upload_complete') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const assetId = body.assetId
      const uploadId = body.uploadId
      const versionNumber = positiveInt(body.versionNumber, 100000)
      const mime = textField(body.mimeType, 40, true)
      const ext = mime ? mimeExtension(mime) : null
      const title = textField(body.title, 160, true)
      const originalFilename = textField(body.originalFilename, 255, true)
      const sourceName = textField(body.sourceName, 120, true)
      const sourceUrl = safeUrl(body.sourcePageUrl)
      const downloadUrl = safeUrl(body.downloadPageUrl)
      const licenceName = textField(body.licenceName, 120, true)
      const licenceUrl = safeUrl(body.licenceUrl)
      const durationMs = positiveInt(body.durationMs, 24 * 60 * 60 * 1000)
      const sampleRateHz = positiveInt(body.sampleRateHz, 384000)
      const channels = positiveInt(body.channels, 8)
      const categories = Array.isArray(body.categories) ? body.categories.filter((v): v is string => typeof v === 'string') : []
      const tags = Array.isArray(body.tags) ? body.tags.filter((v): v is string => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 40).slice(0, 30).map(v => v.trim()) : []
      const attributionText = textField(body.attributionText, 1000) ?? ''
      const copyrightOwner = textField(body.copyrightOwner, 160) ?? ''
      const licenceVersion = textField(body.licenceVersion, 40) ?? ''
      const commercial = body.commercialUseAllowed === true
      const redistribution = body.redistributionAllowed === true
      const modification = body.modificationAllowed === true
      const attributionRequired = body.attributionRequired !== false
      if (!isUuid(assetId) || !isUuid(uploadId) || !versionNumber || !ext || !title || !originalFilename || !sourceName ||
          !sourceUrl || !downloadUrl || !licenceName || !licenceUrl || !durationMs || !sampleRateHz || !channels ||
          categories.length < 1 || categories.length > 10 || categories.some(c => !/^[a-z0-9_]{2,48}$/.test(c))) {
        return reply({ error: 'Upload metadata is incomplete or invalid.' }, 400)
      }
      const { data: uploadSession, error: sessionLookupError } = await admin.from('audio_asset_upload_sessions')
        .select('upload_id,asset_id,version_number,object_path,mime_type,created_by,expires_at,completed_at')
        .eq('upload_id', uploadId).eq('asset_id', assetId).eq('version_number', versionNumber)
        .eq('created_by', auth.user.id).maybeSingle()
      if (sessionLookupError) throw sessionLookupError
      if (!uploadSession || uploadSession.completed_at || new Date(uploadSession.expires_at).getTime() <= Date.now()) {
        return reply({ error: 'Upload session is missing, expired, already completed or belongs to another administrator.' }, 409)
      }
      if (uploadSession.mime_type !== mime) return reply({ error: 'MIME type does not match the upload session.' }, 400)
      const path = uploadSession.object_path
      const { data: object, error: downloadError } = await admin.storage.from(BUCKET).download(path)
      if (downloadError || !object) return reply({ error: 'Uploaded audio file is missing or not yet available.' }, 404)
      if (object.size <= 0 || object.size > MAX_UPLOAD_BYTES) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'Audio file exceeds the 25 MB limit or is empty.' }, 413)
      }
      const bytes = await object.arrayBuffer()
      const byteView = new Uint8Array(bytes)
      const storedMime = (object.type || '').toLowerCase().split(';')[0].trim()
      const mimeAliases: Record<string, string[]> = { 'audio/mpeg':['audio/mpeg','audio/mp3'], 'audio/mp3':['audio/mp3','audio/mpeg'], 'audio/ogg':['audio/ogg'], 'audio/wav':['audio/wav','audio/x-wav'], 'audio/x-wav':['audio/wav','audio/x-wav'], 'audio/flac':['audio/flac'], 'audio/mp4':['audio/mp4','audio/x-m4a'], 'audio/x-m4a':['audio/mp4','audio/x-m4a'], 'audio/aac':['audio/aac'] }
      if (!mime || !storedMime || !mimeAliases[mime]?.includes(storedMime)) { await admin.storage.from(BUCKET).remove([path]); return reply({ error: 'Stored object MIME metadata does not match the upload session.' }, 415) }
      if (!mime || !audioSignatureMatches(mime, byteView)) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'The stored file signature does not match the declared audio format.' }, 415)
      }
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
        .map(v => v.toString(16).padStart(2, '0')).join('')
      const { data: duplicate, error: duplicateError } = await admin.from('audio_asset_checksums')
        .select('id,version_id').eq('algorithm', 'sha256').eq('digest', digest).maybeSingle()
      if (duplicateError) throw duplicateError
      if (duplicate) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'Duplicate audio content detected.', duplicateVersionId: duplicate.version_id, sha256: digest }, 409)
      }
      let malwareScan: { status: 'clean' | 'infected' | 'not_scanned'; scanner: string; reportSha256: string | null }
      try { malwareScan = await scanUploadedAudio(bytes, mime, digest) } catch { await admin.storage.from(BUCKET).remove([path]); console.error('[audio-catalog-api] Malware scanner failed closed; object removed'); return reply({ error: 'Malware scanning failed. Upload rejected and removed.' }, 503) }
      if (malwareScan.status === 'infected') { await admin.storage.from(BUCKET).remove([path]); return reply({ error: 'Malware scanner detected unsafe content. Upload rejected.' }, 422) }
      const registration = {
        assetId, uploadId, versionNumber, path, originalFilename, mimeType: mime, fileSizeBytes: object.size,
        durationMs, sampleRateHz, channels, sha256: digest, title,
        description: textField(body.description, 2000) ?? '', sourceName, sourcePageUrl: sourceUrl,
        downloadPageUrl: downloadUrl, categories: [...new Set(categories)], tags,
        licenceName, licenceVersion, licenceUrl, commercialUseAllowed: commercial,
        redistributionAllowed: redistribution, modificationAllowed: modification,
        attributionRequired, attributionText, copyrightOwner, createdBy: auth.user.id,
      }
      const { data: registered, error: registerError } = await admin.rpc('register_audio_asset_upload', {
        p_payload: registration,
      })
      if (registerError || !registered?.version_id) {
        const { error: cleanupError } = await admin.storage.from(BUCKET).remove([path])
        console.error('[audio-catalog-api] Atomic registration failed:', registerError?.message ?? 'No version returned', cleanupError?.message ?? '')
        return reply({ error: cleanupError ? 'Audio metadata registration failed; storage cleanup requires operator attention.' : 'Audio metadata registration failed and the uploaded object was removed.' }, 422)
      }
      const { error: scanRecordError } = await admin.from('audio_asset_malware_scans').insert({ version_id: registered.version_id, sha256: digest, status: malwareScan.status, scanner_name: malwareScan.scanner, report_sha256: malwareScan.reportSha256 })
      if (scanRecordError) { console.error('[audio-catalog-api] Malware scan attestation not recorded; version remains blocked'); return reply({ error: 'Upload is pending; malware-scan attestation could not be recorded, so the asset remains unavailable.' }, 503) }
      return reply({ accepted: true, assetId, versionId: registered.version_id, versionNumber, sha256: digest, fileSizeBytes: object.size, status: malwareScan.status === 'clean' ? 'pending_verification' : 'pending_malware_scan', malwareScan: malwareScan.status, note: malwareScan.status === 'clean' ? 'Malware scanner reported clean; technical and licence verification remain required.' : 'No scanner configured; this asset cannot be activated or delivered until a clean scan is recorded.' }, 201)
    }

    if (action === 'admin_catalogue') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const query = textField(body.query, 80) ?? ''
      const category = textField(body.category, 48) ?? ''
      const status = textField(body.status, 24) ?? 'all'
      const limit = Math.min(100, positiveInt(body.limit ?? 50, 100) ?? 50)
      const offsetValue = body.offset === undefined ? 0 : Number(body.offset)
      const offset = Number.isSafeInteger(offsetValue) && offsetValue >= 0 ? Math.min(5000, offsetValue) : 0
      if (category && !/^[a-z0-9_]{2,48}$/.test(category)) return reply({ error: 'Invalid category.' }, 400)
      if (!['all','pending','approved','verified','rejected','active','inactive','quarantined','withdrawn','unavailable'].includes(status)) return reply({ error: 'Invalid asset status filter.' }, 400)
      let q = admin.from('audio_assets').select('id,title,description,original_filename,source_name,source_page_url,download_page_url,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,categories,tags,licence_name,licence_version,licence_url,attribution_text,copyright_owner,commercial_use_allowed,redistribution_allowed,modification_allowed,attribution_required,verification_status,is_active,availability_status,asset_version,current_version_id,downloaded_at,verified_at,created_at,updated_at', { count: 'exact' })
      const safeQuery = query.replace(/[^a-zA-Z0-9 _-]/g, '')
      if (safeQuery) q = q.or('title.ilike.%' + safeQuery + '%,source_name.ilike.%' + safeQuery + '%')
      if (category) q = q.contains('categories', [category])
      if (status === 'pending' || status === 'approved' || status === 'verified' || status === 'rejected') q = q.eq('verification_status', status)
      if (status === 'active') q = q.eq('is_active', true)
      if (status === 'inactive') q = q.eq('is_active', false)
      if (status === 'quarantined' || status === 'withdrawn' || status === 'unavailable') q = q.eq('availability_status', status)
      const { data, error, count } = await q.order('updated_at', { ascending: false }).range(offset, offset + limit - 1)
      if (error) throw error
      return reply({ assets: data ?? [], total: count ?? 0, limit, offset })
    }


    if (action === 'admin_verification_reports') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const limit = positiveInt(body.limit, 50) ?? 20
      const { data, error } = await admin.from('audio_asset_verification_runs')
        .select('id,trigger_source,status,started_at,completed_at,assets_examined,assets_passed,assets_failed,report')
        .order('started_at', { ascending: false }).limit(limit)
      if (error) throw error
      return reply({ runs: data ?? [] })
    }

    if (action === 'admin_asset_details') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const assetId = body.assetId
      if (!isUuid(assetId)) return reply({ error: 'A valid audio asset ID is required.' }, 400)
      const [assetResult, versionsResult, licencesResult, attributionsResult, installationsResult, eventsResult, checksResult] = await Promise.all([
        admin.from('audio_assets').select('id,title,description,original_filename,source_name,source_page_url,download_page_url,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,categories,tags,licence_name,licence_version,licence_url,attribution_text,copyright_owner,commercial_use_allowed,redistribution_allowed,modification_allowed,attribution_required,verification_status,is_active,availability_status,asset_version,current_version_id,downloaded_at,verified_at,created_at,updated_at').eq('id', assetId).maybeSingle(),
        admin.from('audio_asset_versions').select('id,version_number,original_filename,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,verification_status,verified_at,acquired_at,parent_version_id,created_at,lifecycle_status,last_verification_at').eq('asset_id', assetId).order('version_number', { ascending: false }),
        admin.from('audio_asset_licences').select('id,version_id,licence_name,licence_version,licence_url,commercial_use_allowed,redistribution_allowed,modification_allowed,attribution_required,attribution_text,copyright_owner,review_status,verified_at,reviewed_by,created_at').eq('asset_id', assetId).order('created_at', { ascending: false }),
        admin.from('audio_asset_attributions').select('id,version_id,creator_name,asset_title,source_url,licence_name,licence_url,required_credit,modifications_description,created_at').eq('asset_id', assetId).order('created_at', { ascending: false }),
        admin.from('audio_asset_installations').select('id,version_id,platform,install_target,status,operational_status,health_checked_at,health_note,installed_at,last_error,created_at,updated_at').eq('asset_id', assetId).order('updated_at', { ascending: false }),
        admin.from('audio_asset_download_events').select('id,version_id,event_type,outcome,created_at,metadata').eq('asset_id', assetId).order('created_at', { ascending: false }).limit(100),
        admin.from('audio_asset_integrity_checks').select('id,version_id,expected_sha256,actual_sha256,expected_size_bytes,actual_size_bytes,signature_valid,checksum_valid,outcome,details,checked_by,created_at').eq('asset_id', assetId).order('created_at', { ascending: false }).limit(20),
      ])
      for (const result of [assetResult, versionsResult, licencesResult, attributionsResult, installationsResult, eventsResult, checksResult]) if (result.error) throw result.error
      if (!assetResult.data) return reply({ error: 'Audio asset not found.' }, 404)
      const versionIds = (versionsResult.data ?? []).map(v => v.id)
      const { data: scans, error: scansError } = versionIds.length ? await admin.from('audio_asset_malware_scans').select('id,version_id,sha256,status,scanner_name,report_sha256,created_at').in('version_id', versionIds).order('created_at', { ascending: false }) : { data: [], error: null }
      if (scansError) throw scansError
      return reply({ asset: assetResult.data, versions: versionsResult.data ?? [], licences: licencesResult.data ?? [], attributions: attributionsResult.data ?? [], installations: installationsResult.data ?? [], downloads: eventsResult.data ?? [], integrityChecks: checksResult.data ?? [], malwareScans: scans ?? [] })
    }

    if (action === 'admin_categories') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const { data, error } = await admin.from('audio_asset_categories').select('category_id,display_name,description,sort_order,is_enabled,created_at').order('sort_order')
      if (error) throw error
      return reply({ categories: data ?? [] })
    }

    if (action === 'admin_category_update') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const categoryId = textField(body.categoryId, 48, true)
      const displayName = textField(body.displayName, 80, true)
      const description = textField(body.description, 500) ?? ''
      const enabled = body.enabled
      if (!categoryId || !/^[a-z0-9_]{2,48}$/.test(categoryId) || !displayName || typeof enabled !== 'boolean') return reply({ error: 'Invalid category fields.' }, 400)
      const { data, error } = await admin.from('audio_asset_categories').update({ display_name: displayName, description, is_enabled: enabled }).eq('category_id', categoryId).select('category_id,display_name,description,sort_order,is_enabled').single()
      if (error) throw error
      return reply({ category: data })
    }

    if (action === 'admin_file_check') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const assetId = body.assetId
      const versionId = body.versionId
      if (!isUuid(assetId) || !isUuid(versionId)) return reply({ error: 'A valid asset and version ID are required.' }, 400)
      const { data: version, error: versionError } = await admin.from('audio_asset_versions')
        .select('id,asset_id,storage_path,mime_type,file_size_bytes,sha256,version_number').eq('id', versionId).eq('asset_id', assetId).maybeSingle()
      if (versionError) throw versionError
      if (!version) return reply({ error: 'Audio version not found.' }, 404)
      const { data: assetState, error: assetStateError } = await admin.from('audio_assets').select('current_version_id').eq('id', assetId).maybeSingle()
      if (assetStateError) throw assetStateError
      const { data: object, error: objectError } = await admin.storage.from(BUCKET).download(version.storage_path)
      if (objectError || !object) {
        const { error: auditError } = await admin.from('audio_asset_integrity_checks').insert({ asset_id: assetId, version_id: versionId, expected_sha256: version.sha256, expected_size_bytes: version.file_size_bytes, outcome: 'missing', details: objectError?.message ?? 'Stored object not found.', checked_by: auth.user.id })
        if (auditError) throw auditError
        if (assetState?.current_version_id === versionId) {
          const { error: quarantineError } = await admin.from('audio_assets').update({ is_active: false, availability_status: 'quarantined', updated_at: new Date().toISOString() }).eq('id', assetId)
          if (quarantineError) throw quarantineError
        }
        return reply({ valid: false, outcome: 'missing', error: assetState?.current_version_id === versionId ? 'Current stored audio object is missing; asset has been quarantined.' : 'Historical version object is missing; the current version remains unchanged.' }, 404)
      }
      const bytes = await object.arrayBuffer()
      const actualSha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(v => v.toString(16).padStart(2, '0')).join('')
      const signatureValid = audioSignatureMatches(version.mime_type, new Uint8Array(bytes))
      const checksumValid = actualSha256 === version.sha256
      const sizeValid = object.size === Number(version.file_size_bytes)
      const valid = signatureValid && checksumValid && sizeValid
      const { error: auditError } = await admin.from('audio_asset_integrity_checks').insert({
        asset_id: assetId, version_id: versionId, expected_sha256: version.sha256, actual_sha256: actualSha256,
        expected_size_bytes: version.file_size_bytes, actual_size_bytes: object.size, signature_valid: signatureValid,
        checksum_valid: checksumValid, outcome: valid ? 'passed' : 'failed',
        details: valid ? 'Stored bytes match registered SHA-256, size and declared container signature. This does not replace FFmpeg/FFprobe codec and duration validation.' : 'Stored bytes failed checksum, size or signature verification.',
        checked_by: auth.user.id,
      })
      if (auditError) throw auditError
      if (!valid && assetState?.current_version_id === versionId) {
        const { error } = await admin.from('audio_assets').update({ is_active: false, availability_status: 'quarantined', updated_at: new Date().toISOString() }).eq('id', assetId)
        if (error) throw error
      }
      return reply({ valid, outcome: valid ? 'passed' : 'failed', sha256: actualSha256, fileSizeBytes: object.size, signatureValid, checksumValid, sizeValid, note: 'Byte integrity and file signature only; technical codec/duration verification requires FFmpeg/FFprobe.' }, valid ? 200 : 422)
    }


    if (action === 'admin_malware_rescan') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const assetId = body.assetId
      const versionId = body.versionId
      if (!isUuid(assetId) || !isUuid(versionId)) return reply({ error: 'A valid asset and version ID are required.' }, 400)
      const { data: version, error: versionError } = await admin.from('audio_asset_versions')
        .select('id,asset_id,storage_path,mime_type,file_size_bytes,sha256').eq('id', versionId).eq('asset_id', assetId).maybeSingle()
      if (versionError) throw versionError
      if (!version) return reply({ error: 'Audio version not found.' }, 404)
      const { data: object, error: objectError } = await admin.storage.from(BUCKET).download(version.storage_path)
      if (objectError || !object) return reply({ error: 'Stored audio object is missing.' }, 404)
      if (object.size <= 0 || object.size > MAX_UPLOAD_BYTES) return reply({ error: 'Stored object exceeds the audio scan size limit.' }, 413)
      const bytes = await object.arrayBuffer()
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(v => v.toString(16).padStart(2, '0')).join('')
      const signatureValid = audioSignatureMatches(version.mime_type, new Uint8Array(bytes))
      const sizeValid = object.size > 0 && object.size <= MAX_UPLOAD_BYTES && object.size === Number(version.file_size_bytes)
      if (!sizeValid || digest !== version.sha256 || !signatureValid) {
        const { error: recordError } = await admin.from('audio_asset_malware_scans').insert({
          version_id: version.id, sha256: version.sha256, status: 'error', scanner_name: 'pre-scan-integrity-check',
        })
        if (recordError) throw recordError
        const { data: current } = await admin.from('audio_assets').select('current_version_id').eq('id', assetId).maybeSingle()
        if (current?.current_version_id === versionId) {
          const { error } = await admin.from('audio_assets').update({ is_active: false, availability_status: 'quarantined', updated_at: new Date().toISOString() }).eq('id', assetId)
          if (error) throw error
        }
        return reply({ clean: false, error: 'File failed size, SHA-256 or signature verification before malware scanning; current asset was quarantined when applicable.' }, 422)
      }
      let result: { status: 'clean' | 'infected' | 'not_scanned'; scanner: string; reportSha256: string | null }
      try { result = await scanUploadedAudio(bytes, version.mime_type, digest) }
      catch {
        const { error } = await admin.from('audio_asset_malware_scans').insert({ version_id: version.id, sha256: version.sha256, status: 'error', scanner_name: 'scanner-error' })
        if (error) throw error
        console.error('[audio-catalog-api] Malware rescan failed closed')
        return reply({ clean: false, error: 'Malware scanner failed; the version remains blocked.' }, 503)
      }
      const { error: scanRecordError } = await admin.from('audio_asset_malware_scans').insert({
        version_id: version.id, sha256: version.sha256, status: result.status,
        scanner_name: result.scanner, report_sha256: result.reportSha256,
      })
      if (scanRecordError) throw scanRecordError
      if (result.status === 'infected') {
        const { data: current } = await admin.from('audio_assets').select('current_version_id').eq('id', assetId).maybeSingle()
        if (current?.current_version_id === versionId) {
          const { error } = await admin.from('audio_assets').update({ is_active: false, availability_status: 'quarantined', updated_at: new Date().toISOString() }).eq('id', assetId)
          if (error) throw error
        }
        return reply({ clean: false, status: 'infected', error: 'Malware scanner detected unsafe content; current asset was quarantined when applicable.' }, 422)
      }
      if (result.status !== 'clean') return reply({ clean: false, status: 'not_scanned', error: 'No malware scanner is configured. The version remains blocked.' }, 503)
      return reply({ clean: true, status: 'clean', scanner: result.scanner, versionId })
    }

    if (action === 'admin_asset_activation') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const assetId = body.assetId
      const versionId = body.versionId
      const activate = body.activate
      if (!isUuid(assetId) || typeof activate !== 'boolean' || (activate && !isUuid(versionId))) return reply({ error: 'A valid asset, activation state and (when activating) version are required.' }, 400)
      if (!activate) {
        const { data, error } = await admin.from('audio_assets').update({ is_active: false, availability_status: 'withdrawn', updated_at: new Date().toISOString() }).eq('id', assetId).select('id,is_active,availability_status').single()
        if (error) throw error
        return reply({ asset: data, note: 'Asset withdrawn. Historical versions and user references are retained.' })
      }
      const { error } = await admin.rpc('set_current_audio_asset_version', { p_asset_id: assetId, p_version_id: versionId })
      if (error) return reply({ error: 'Activation blocked: version must be acquired, technically verified, malware-scanned clean and covered by a verified commercial redistribution licence.' }, 422)
      const { data, error: readError } = await admin.from('audio_assets').select('id,is_active,availability_status,current_version_id,asset_version').eq('id', assetId).single()
      if (readError) throw readError
      return reply({ asset: data })
    }

    if (action === 'admin_attribution_update') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const attributionId = body.attributionId
      const creatorName = textField(body.creatorName, 160) ?? ''
      const requiredCredit = textField(body.requiredCredit, 1000) ?? ''
      const modificationsDescription = textField(body.modificationsDescription, 1000) ?? ''
      if (!isUuid(attributionId)) return reply({ error: 'A valid attribution record ID is required.' }, 400)
      const { data, error } = await admin.from('audio_asset_attributions').update({
        creator_name: creatorName || null, required_credit: requiredCredit || null,
        modifications_description: modificationsDescription || null,
      }).eq('id', attributionId).select('id,asset_id,version_id,creator_name,required_credit,modifications_description,source_url,licence_url').single()
      if (error) throw error
      return reply({ attribution: data })
    }

    if (action === 'admin_installation_update') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const assetId = body.assetId
      const versionId = body.versionId
      const platform = body.platform
      const target = textField(body.installTarget, 120, true)
      const status = body.status
      const lastError = textField(body.lastError, 1000) ?? null
      if (!isUuid(assetId) || !isUuid(versionId) || !['web','android','ios','backend'].includes(String(platform)) || !target || !['pending','installed','failed','removed','rolled_back'].includes(String(status))) return reply({ error: 'Invalid installation record.' }, 400)
      if (status === 'installed') {
        const { data: asset, error } = await admin.from('audio_assets').select('id,is_active,availability_status,current_version_id').eq('id', assetId).maybeSingle()
        if (error) throw error
        if (!asset || !asset.is_active || asset.availability_status !== 'available' || asset.current_version_id !== versionId) return reply({ error: 'Only the currently active, approved version can be recorded as installed.' }, 422)
      }
      const { data, error } = await admin.from('audio_asset_installations').upsert({
        asset_id: assetId, version_id: versionId, platform, install_target: target, status,
        installed_by: auth.user.id, installed_at: status === 'installed' ? new Date().toISOString() : null,
        last_error: lastError, updated_at: new Date().toISOString(),
      }, { onConflict: 'asset_id,version_id,platform,install_target' }).select('id,asset_id,version_id,platform,install_target,status,installed_at,last_error,updated_at').single()
      if (error) throw error
      return reply({ installation: data })
    }

    if (action === 'admin_installation_health_update') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const installationId = body.installationId
      const operationalStatus = body.operationalStatus
      const healthNote = textField(body.healthNote, 1000) ?? ''
      if (!isUuid(installationId) || !['operational','degraded','offline'].includes(String(operationalStatus))) return reply({ error: 'A valid installation and operational health state are required.' }, 400)
      const { data, error } = await admin.from('audio_asset_installations').update({
        operational_status: operationalStatus, health_checked_at: new Date().toISOString(),
        health_checked_by: auth.user.id, health_note: healthNote, updated_at: new Date().toISOString(),
      }).eq('id', installationId).select('id,asset_id,version_id,platform,install_target,status,operational_status,health_checked_at,health_note').single()
      if (error) throw error
      return reply({ installation: data, note: 'Operational status is an administrator-attested health check, not an automated device probe.' })
    }

    if (action === 'admin_download_history') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const limit = Math.min(200, positiveInt(body.limit ?? 100, 200) ?? 100)
      const { data, error } = await admin.from('audio_asset_download_events').select('id,asset_id,version_id,user_id,event_type,outcome,created_at,metadata').order('created_at', { ascending: false }).limit(limit)
      if (error) throw error
      return reply({ downloads: data ?? [] })
    }

    if (action === 'admin_review_licence') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const versionId = body.versionId
      const licenceId = body.licenceId
      const decision = body.decision
      if (!isUuid(versionId) || !isUuid(licenceId) || !['verified', 'rejected'].includes(String(decision))) {
        return reply({ error: 'A valid licence, version and review decision are required.' }, 400)
      }
      const { data: licence, error: readError } = await admin.from('audio_asset_licences')
        .select('id,asset_id,version_id,commercial_use_allowed,redistribution_allowed,licence_url')
        .eq('id', licenceId).eq('version_id', versionId).maybeSingle()
      if (readError) throw readError
      if (!licence) return reply({ error: 'Licence record not found.' }, 404)
      if (decision === 'verified' && (!licence.commercial_use_allowed || !licence.redistribution_allowed)) {
        return reply({ error: 'A licence without commercial-use and redistribution rights cannot be approved for TIKORA distribution.' }, 422)
      }
      const { data, error } = await admin.from('audio_asset_licences').update({
        review_status: decision, verified_at: decision === 'verified' ? new Date().toISOString() : null,
        reviewed_by: auth.user.id,
      }).eq('id', licenceId).select('id,review_status,verified_at').single()
      if (error) throw error
      return reply({ licence: data, note: 'Licence approval does not technically verify or activate the audio version.' })
    }

    if (action === 'admin_version_history' || action === 'admin_duplicate_check' || action === 'admin_storage_report') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      if (action === 'admin_version_history') {
        const assetId = body.assetId
        if (!isUuid(assetId)) return reply({ error: 'A valid audio asset ID is required.' }, 400)
        const { data, error } = await admin.from('audio_asset_versions')
          .select('id,version_number,original_filename,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,verification_status,verified_at,acquired_at,created_at')
          .eq('asset_id', assetId).order('version_number', { ascending: false })
        if (error) throw error
        return reply({ versions: data ?? [] })
      }
      if (action === 'admin_duplicate_check') {
        const digest = textField(body.sha256, 64, true)
        if (!digest || !/^[a-f0-9]{64}$/.test(digest)) return reply({ error: 'A lowercase SHA-256 digest is required.' }, 400)
        const { data, error } = await admin.from('audio_asset_checksums').select('version_id,verified_at')
          .eq('algorithm', 'sha256').eq('digest', digest).maybeSingle()
        if (error) throw error
        return reply({ duplicate: Boolean(data), existing: data ?? null })
      }
      const { data: assets, error: assetError } = await admin.from('audio_assets')
        .select('id,file_size_bytes,availability_status,verification_status,is_active,updated_at')
      if (assetError) throw assetError
      const { data: events, error: eventError } = await admin.from('audio_asset_download_events')
        .select('event_type,outcome,created_at').order('created_at', { ascending: false }).limit(100)
      if (eventError) throw eventError
      const { data: bucket, error: bucketError } = await admin.storage.getBucket(BUCKET)
      const rows = assets ?? []
      return reply({
        bucket: BUCKET, bucketConfigured: !bucketError && Boolean(bucket),
        bucketPrivate: bucket ? bucket.public === false : null,
        bucketFileSizeLimit: bucket?.file_size_limit ?? null,
        catalogueAssets: rows.length,
        catalogueBytes: rows.reduce((sum, row) => sum + Number(row.file_size_bytes || 0), 0),
        activeAssets: rows.filter(row => row.is_active && row.availability_status === 'available').length,
        pendingAssets: rows.filter(row => row.verification_status === 'pending').length,
        recentAccessEvents: events ?? [],
        note: 'Includes private-bucket configuration health and catalogue-derived totals; it is not a full Storage usage/egress meter.',
      })
    }

    return reply({ error: 'Unsupported audio backend action.' }, 400)
  } catch (error) {
    console.error('[audio-catalog-api] Request failed:', error instanceof Error ? error.message : 'unknown error')
    return reply({ error: 'Audio backend request failed. Check the request and service logs.' }, 500)
  }
})
