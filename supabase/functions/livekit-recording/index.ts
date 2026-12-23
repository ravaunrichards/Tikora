import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import {
  EncodedFileType,
  FileOutput,
  LiveKitAPI,
  Output,
  S3Upload,
  StartEgressRequest,
  StorageConfig,
  TemplateSource,
  WebhookConfig,
} from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function liveKitHttpUrl(value: string) {
  const url = new URL(value)
  if (url.protocol === 'wss:') url.protocol = 'https:'
  if (url.protocol === 'ws:') url.protocol = 'http:'
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new Error('LIVEKIT_URL must use a secure wss:// or https:// endpoint.')
  }
  return url.toString().replace(/\/$/, '')
}

function createLiveKitApi() {
  const url = Deno.env.get('LIVEKIT_URL') ?? ''
  const apiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  if (!url || isPlaceholderCredential(apiKey) || isPlaceholderCredential(apiSecret)) throw new Error('LiveKit credentials are not configured.')
  return new LiveKitAPI({ host: liveKitHttpUrl(url), apiKey, secret: apiSecret })
}

function getStorageConfig() {
  const endpoint = Deno.env.get('LIVEKIT_EGRESS_S3_ENDPOINT') ?? ''
  const region = Deno.env.get('LIVEKIT_EGRESS_S3_REGION') ?? ''
  const bucket = Deno.env.get('LIVEKIT_EGRESS_S3_BUCKET') ?? 'tikora-replays'
  const accessKey = Deno.env.get('LIVEKIT_EGRESS_S3_ACCESS_KEY') ?? ''
  const secret = Deno.env.get('LIVEKIT_EGRESS_S3_SECRET') ?? ''
  if (!endpoint || !region || !accessKey || !secret) {
    throw new Error('Recording storage is not configured. Add the private Supabase Storage S3 credentials.')
  }
  const parsed = new URL(endpoint)
  if (parsed.protocol !== 'https:' || !parsed.pathname.endsWith('/storage/v1/s3')) {
    throw new Error('Recording storage endpoint must be the HTTPS Supabase Storage S3 endpoint.')
  }
  return { endpoint: parsed.toString().replace(/\/$/, ''), region, bucket, accessKey, secret }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authorization required' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Recording service is not configured.' }, 503)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ error: 'Invalid session.' }, 401)

  let body: { action?: string; roomId?: string; recordingId?: string; force?: boolean }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const userId = authData.user.id

  if (body.action === 'playback') {
    if (!body.recordingId) return json({ error: 'Recording ID is required.' }, 400)
    // This read uses the caller JWT and existing live_recordings RLS policies.
    const { data: recording, error } = await userClient
      .from('live_recordings')
      .select('id, storage_path, status')
      .eq('id', body.recordingId)
      .eq('status', 'ready')
      .maybeSingle()
    if (error || !recording) return json({ error: 'Recording is unavailable or you do not have permission to view it.' }, 404)

    const bucket = Deno.env.get('LIVEKIT_EGRESS_S3_BUCKET') ?? 'tikora-replays'
    const { data: signed, error: signError } = await admin.storage
      .from(bucket)
      .createSignedUrl(recording.storage_path, 60 * 60)
    if (signError || !signed?.signedUrl) return json({ error: 'Could not create a secure replay URL.' }, 503)
    return json({ url: signed.signedUrl, expiresIn: 3600 })
  }

  if (body.action !== 'start' && body.action !== 'stop') {
    return json({ error: 'Action must be start, stop or playback.' }, 400)
  }
  if (!body.roomId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(body.roomId)) {
    return json({ error: 'A valid LIVE room ID is required.' }, 400)
  }

  const { data: room, error: roomError } = await admin
    .from('live_rooms')
    .select('id, room_name, title, host_id, status, replay_enabled, mode')
    .eq('id', body.roomId)
    .maybeSingle()
  if (roomError || !room) return json({ error: 'LIVE room not found.' }, 404)
  if (room.host_id !== userId) return json({ error: 'Only the LIVE host can manage its recording.' }, 403)

  if (body.action === 'start') {
    // LIVE recording is a professional production tool: require an active LIVE PRO
    // membership with the explicit production_tools entitlement. Stop/playback remain
    // available so an expired or suspended membership cannot strand an active recording.
    const { data: membership, error: membershipError } = await admin
      .from('live_pro_memberships')
      .select('id, ends_at, status, live_pro_tiers!inner(entitlements)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle()
    const tier = membership?.live_pro_tiers as { entitlements?: Record<string, unknown> } | null
    const hasProductionTools = !membershipError && membership &&
      (!membership.ends_at || new Date(membership.ends_at).getTime() > Date.now()) &&
      tier?.entitlements?.production_tools === true
    if (!hasProductionTools) return json({ error: 'LIVE recording requires an active LIVE PRO membership with production tools enabled.' }, 403)

    if (room.status !== 'live') return json({ error: 'Recording can only start while the room is live.' }, 409)
    if (!room.replay_enabled && body.force !== true) {
      return json({ error: 'Replay recording is disabled for this LIVE room.' }, 409)
    }

    const { data: existing, error: existingError } = await admin
      .from('live_recordings')
      .select('id, egress_id, status')
      .eq('room_id', room.id)
      .eq('host_id', userId)
      .eq('status', 'processing')
      .maybeSingle()
    if (existingError) return json({ error: 'Could not check the current recording state.' }, 500)
    if (existing?.egress_id) return json({ started: true, recordingId: existing.id, egressId: existing.egress_id, alreadyRunning: true })
    if (existing) return json({ error: 'A recording is already being started for this LIVE room. Try again shortly.' }, 409)

    let storage: ReturnType<typeof getStorageConfig>
    try {
      storage = getStorageConfig()
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Recording storage is not configured.' }, 503)
    }

    const recordingId = crypto.randomUUID()
    const storagePath = `live-recordings/${userId}/${recordingId}.mp4`
    const { error: insertError } = await admin.from('live_recordings').insert({
      id: recordingId,
      room_id: room.id,
      host_id: userId,
      title: room.title || 'LIVE replay',
      storage_path: storagePath,
      visibility: 'private',
      status: 'processing',
    })
    if (insertError) return json({ error: insertError.code === '23505' ? 'A recording is already active for this LIVE room.' : 'Could not create the recording record.' }, insertError.code === '23505' ? 409 : 500)

    let api: LiveKitAPI | null = null
    let startedEgressId: string | null = null
    try {
      api = createLiveKitApi()
      const webhookUrl = Deno.env.get('LIVEKIT_RECORDING_WEBHOOK_URL') ??
        `${supabaseUrl.replace(/\/$/, '')}/functions/v1/livekit-recording-webhook`
      const output = new Output({
        config: {
          case: 'file',
          value: new FileOutput({
            filepath: storagePath,
            fileType: EncodedFileType.MP4,
            disableManifest: true,
          }),
        },
        storage: new StorageConfig({
          provider: {
            case: 's3',
            value: new S3Upload({
            accessKey: storage.accessKey,
            secret: storage.secret,
            bucket: storage.bucket,
            region: storage.region,
            endpoint: storage.endpoint,
              forcePathStyle: true,
            }),
          },
        }),
      })
      const request = new StartEgressRequest({
        roomName: room.room_name,
        source: { case: 'template', value: new TemplateSource({ layout: 'grid', audioOnly: room.mode === 'audio_only' }) },
        outputs: [output],
        webhooks: [new WebhookConfig({ url: webhookUrl })],
      })
      const egress = await api.egress.startEgress(request)
      if (!egress.egressId) throw new Error('LiveKit did not return an Egress ID.')
      startedEgressId = egress.egressId
      const { error: updateError } = await admin.from('live_recordings')
        .update({ egress_id: egress.egressId, updated_at: new Date().toISOString() })
        .eq('id', recordingId)
      if (updateError) throw new Error('Egress started, but its recording record could not be updated.')
      const { error: roomUpdateError } = await admin.from('live_rooms')
        .update({ recording_active: true })
        .eq('id', room.id)
        .eq('host_id', userId)
      if (roomUpdateError) throw new Error('Egress started, but the LIVE recording indicator could not be published.')
      return json({ started: true, recordingId, egressId: egress.egressId })
    } catch (error) {
      if (startedEgressId && api) await api.egress.stopEgress(startedEgressId).catch(() => undefined)
      await admin.storage.from(storage.bucket).remove([storagePath]).catch(() => undefined)
      await admin.from('live_rooms').update({ recording_active: false }).eq('id', room.id)
      await admin.from('live_recordings').update({
        status: 'failed',
        ended_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        error_message: error instanceof Error ? error.message.slice(0, 1000) : 'Egress could not start.',
      }).eq('id', recordingId)
      return json({ error: error instanceof Error ? error.message : 'Recording could not start.' }, 503)
    }
  }

  const { data: active, error: activeError } = await admin
    .from('live_recordings')
    .select('id, egress_id')
    .eq('room_id', room.id)
    .eq('host_id', userId)
    .eq('status', 'processing')
    .maybeSingle()
  if (activeError) return json({ error: 'Could not load the active recording.' }, 500)
  if (active && !active.egress_id) {
    return json({ error: 'Recording is still starting. Retry the stop request shortly.' }, 409)
  }
  if (!active) {
    await admin.from('live_rooms').update({ recording_active: false }).eq('id', room.id)
    return json({ stopped: true, alreadyStopped: true })
  }
  try {
    const api = createLiveKitApi()
    await api.egress.stopEgress(active.egress_id)
    await admin.from('live_recordings').update({ updated_at: new Date().toISOString() }).eq('id', active.id)
    await admin.from('live_rooms').update({ recording_active: false }).eq('id', room.id)
    return json({ stopped: true, recordingId: active.id })
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Recording could not stop.' }, 503)
  }
})
