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
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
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

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405)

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
  try { body = await request.json() } catch { return reply({ error: 'A valid JSON body is required.' }, 400) }
  const action = textField(body.action, 40, true)
  if (!action) return reply({ error: 'An action is required.' }, 400)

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
      const offset = Math.min(500, positiveInt(body.offset ?? 1, 500) ? Number(body.offset) : 1) - 1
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
      const { data, error } = await userClient.from('audio_assets')
        .select(PUBLIC_ASSET_FIELDS + ',availability_status,is_active,verification_status,current_version_id')
        .eq('id', assetId).maybeSingle()
      if (error) throw error
      if (!data || !data.is_active || data.availability_status !== 'available' || data.verification_status !== 'verified') {
        return reply({ available: false, error: 'Audio asset is not available.' }, 404)
      }
      const { data: version, error: versionError } = await userClient.from('audio_asset_versions')
        .select('version_number,sha256,file_size_bytes,duration_ms,sample_rate_hz,channels,verification_status')
        .eq('id', data.current_version_id).eq('asset_id', assetId).maybeSingle()
      if (versionError) throw versionError
      if (!version || version.verification_status !== 'verified') return reply({ available: false }, 404)
      const { data: licence, error: licenceError } = await userClient.from('audio_asset_licences')
        .select('licence_name,licence_version,licence_url,attribution_required,attribution_text,copyright_owner')
        .eq('asset_id', assetId).eq('version_id', data.current_version_id).eq('review_status', 'verified')
        .eq('commercial_use_allowed', true).eq('redistribution_allowed', true).maybeSingle()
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
      const path = `assets/${assetId}/${uploadId}.${ext}`
      const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: false })
      if (error || !data?.token || !data?.signedUrl) {
        console.error('[audio-catalog-api] Signed upload URL failed:', error?.message)
        return reply({ error: 'Could not create a secure upload session. Confirm the private audio bucket exists.' }, 503)
      }
      return reply({ uploadId, assetId, versionNumber, path, token: data.token, signedUrl: data.signedUrl, expiresInSeconds: 7200 }, 201)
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
      const tags = Array.isArray(body.tags) ? body.tags.filter((v): v is string => typeof v === 'string').slice(0, 30) : []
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
      const path = `assets/${assetId}/${uploadId}.${ext}`
      const { data: object, error: downloadError } = await admin.storage.from(BUCKET).download(path)
      if (downloadError || !object) return reply({ error: 'Uploaded audio file is missing or not yet available.' }, 404)
      if (object.size <= 0 || object.size > MAX_UPLOAD_BYTES) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'Audio file exceeds the 25 MB limit or is empty.' }, 413)
      }
      const bytes = await object.arrayBuffer()
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
        .map(v => v.toString(16).padStart(2, '0')).join('')
      const { data: duplicate, error: duplicateError } = await admin.from('audio_asset_checksums')
        .select('id,version_id').eq('algorithm', 'sha256').eq('digest', digest).maybeSingle()
      if (duplicateError) throw duplicateError
      if (duplicate) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'Duplicate audio content detected.', duplicateVersionId: duplicate.version_id, sha256: digest }, 409)
      }
      const { data: knownAsset, error: assetLookupError } = await admin.from('audio_assets').select('id,title')
        .eq('id', assetId).maybeSingle()
      if (assetLookupError) throw assetLookupError
      if ((versionNumber === 1 && knownAsset) || (versionNumber > 1 && !knownAsset)) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'Asset/version state does not match this upload session.' }, 409)
      }
      const { data: categoryRows, error: categoryError } = await admin.from('audio_asset_categories')
        .select('category_id').in('category_id', categories).eq('is_enabled', true)
      if (categoryError) throw categoryError
      if ((categoryRows?.length ?? 0) !== new Set(categories).size) {
        await admin.storage.from(BUCKET).remove([path])
        return reply({ error: 'One or more audio categories are unknown or disabled.' }, 400)
      }
      const createdAt = new Date().toISOString()
      if (!knownAsset) {
        const { error } = await admin.from('audio_assets').insert({
          id: assetId, title, description: textField(body.description, 2000) ?? '',
          original_filename: originalFilename, source_name: sourceName, source_page_url: sourceUrl,
          download_page_url: downloadUrl, storage_path: path, mime_type: mime, file_size_bytes: object.size,
          duration_ms: durationMs, sample_rate_hz: sampleRateHz, channels, sha256: digest,
          categories, tags, licence_name: licenceName, licence_version: licenceVersion || null,
          licence_url: licenceUrl, attribution_text: attributionText || null, copyright_owner: copyrightOwner || null,
          commercial_use_allowed: commercial, redistribution_allowed: redistribution, modification_allowed: modification,
          attribution_required: attributionRequired, verification_status: 'pending', is_active: false,
        })
        if (error) throw error
      }
      const { data: parentRows, error: parentError } = await admin.from('audio_asset_versions')
        .select('id').eq('asset_id', assetId).order('version_number', { ascending: false }).limit(1)
      if (parentError) throw parentError
      const { data: version, error: versionInsertError } = await admin.from('audio_asset_versions').insert({
        asset_id: assetId, version_number: versionNumber, storage_path: path, original_filename: originalFilename,
        mime_type: mime, file_size_bytes: object.size, duration_ms: durationMs, sample_rate_hz: sampleRateHz,
        channels, sha256: digest, verification_status: 'pending', acquired_at: createdAt,
        parent_version_id: parentRows?.[0]?.id ?? null, created_by: auth.user.id,
      }).select('id').single()
      if (versionInsertError || !version) throw versionInsertError ?? new Error('Version metadata insert failed.')
      const { error: checksumError } = await admin.from('audio_asset_checksums').insert({
        version_id: version.id, digest, verified_at: createdAt,
      })
      if (checksumError) throw checksumError
      const { error: licenceError } = await admin.from('audio_asset_licences').insert({
        asset_id: assetId, version_id: version.id, licence_name: licenceName, licence_version: licenceVersion || null,
        licence_url: licenceUrl, commercial_use_allowed: commercial, redistribution_allowed: redistribution,
        modification_allowed: modification, attribution_required: attributionRequired,
        attribution_text: attributionText || null, copyright_owner: copyrightOwner || null, review_status: 'pending',
      })
      if (licenceError) throw licenceError
      const links = categories.map(category_id => ({ asset_id: assetId, category_id }))
      const { error: linkError } = await admin.from('audio_asset_category_links').insert(links)
      if (linkError) throw linkError
      if (attributionText || copyrightOwner) {
        const { error } = await admin.from('audio_asset_attributions').insert({
          asset_id: assetId, version_id: version.id, creator_name: copyrightOwner || null,
          asset_title: title, source_url: sourceUrl, licence_name: licenceName, licence_url: licenceUrl,
          required_credit: attributionText || null,
        })
        if (error) throw error
      }
      return reply({
        accepted: true, assetId, versionId: version.id, versionNumber, sha256: digest,
        fileSizeBytes: object.size, status: 'pending_verification',
        note: 'The byte checksum was computed from the stored object. Technical metadata and licence claims remain pending review; this asset is not available to users.',
      }, 201)
    }

    if (action === 'admin_review_licence') {
      if (!await requireAdmin()) return reply({ error: 'Administrator access required.' }, 403)
      const versionId = body.versionId
      const licenceId = body.licenceId
      const decision = body.decision
      const note = textField(body.reviewNote, 1000) ?? ''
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
      const rows = assets ?? []
      return reply({
        bucket: BUCKET, catalogueAssets: rows.length,
        catalogueBytes: rows.reduce((sum, row) => sum + Number(row.file_size_bytes || 0), 0),
        activeAssets: rows.filter(row => row.is_active && row.availability_status === 'available').length,
        pendingAssets: rows.filter(row => row.verification_status === 'pending').length,
        recentAccessEvents: events ?? [],
        note: 'Catalogue-derived totals only; this report is not a full Storage bucket usage/egress meter.',
      })
    }

    return reply({ error: 'Unsupported audio backend action.' }, 400)
  } catch (error) {
    console.error('[audio-catalog-api] Request failed:', error instanceof Error ? error.message : 'unknown error')
    return reply({ error: 'Audio backend request failed. Check the request and service logs.' }, 500)
  }
})
