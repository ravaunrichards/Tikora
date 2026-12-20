import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { LiveKitAPI } from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

function liveKitHttpUrl(value: string) {
  const url = new URL(value)
  if (url.protocol === 'wss:') url.protocol = 'https:'
  if (url.protocol === 'ws:') url.protocol = 'http:'
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') throw new Error('LiveKit endpoint must use secure transport.')
  return url.toString().replace(/\/$/, '')
}

function createApi() {
  const url = Deno.env.get('LIVEKIT_URL') ?? ''
  const apiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const secret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  if (isPlaceholderCredential(url) || isPlaceholderCredential(apiKey) || isPlaceholderCredential(secret)) throw new Error('LiveKit credentials are not configured in Supabase Edge Function secrets.')
  return new LiveKitAPI({ host: liveKitHttpUrl(url), apiKey, secret })
}

function requiredString(value: unknown, field: string, max = 256) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(field + ' is required.')
  return value.trim()
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ ok: false, error: 'Authentication required.' }, 401)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ ok: false, error: 'Admin service is not configured.' }, 503)

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ ok: false, error: 'Invalid or expired session.' }, 401)

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: grant, error: grantError } = await admin.from('tikora_admins').select('role').eq('user_id', authData.user.id).maybeSingle()
  if (grantError || grant?.role !== 'super_admin') return json({ ok: false, error: 'Super Admin authorization required.' }, 403)

  let body: { action?: string; payload?: Record<string, unknown> }
  try { body = await request.json() } catch { return json({ ok: false, error: 'Invalid JSON body.' }, 400) }
  const action = typeof body.action === 'string' ? body.action : ''
  const payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload) ? body.payload : {}

  try {
    if (action === 'health') {
      const liveKitUrl = Deno.env.get('LIVEKIT_URL') ?? ''
      const liveKitApiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
      const liveKitApiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
      const configured = Boolean(liveKitUrl && !isPlaceholderCredential(liveKitUrl) &&
        !isPlaceholderCredential(liveKitApiKey) && !isPlaceholderCredential(liveKitApiSecret))
      if (!configured) return json({ ok: true, data: { configured: false, connected: false } })
      await createApi().room.listRooms()
      return json({ ok: true, data: { configured: true, connected: true } })
    }
    const api = createApi()
    let data: unknown
    let mutation = false
    let auditDetails: Record<string, unknown> = {}

    switch (action) {
      case 'list_rooms': {
        const result = await api.room.listRooms()
        data = { rooms: result || [] }
        break
      }
      case 'list_participants': {
        const roomName = requiredString(payload.roomName, 'Room name')
        const result = await api.room.listParticipants(roomName)
        data = { participants: result || [] }
        break
      }
      case 'list_egress': {
        const result = await api.egress.listEgress({})
        data = { items: result || [] }
        break
      }
      case 'list_ingress': {
        const result = await api.ingress.listIngress({})
        data = { items: result || [] }
        break
      }
      case 'remove_participant': {
        const roomName = requiredString(payload.roomName, 'Room name')
        const identity = requiredString(payload.identity, 'Participant identity')
        await api.room.removeParticipant(roomName, identity)
        mutation = true
        auditDetails = { roomName, identity }
        data = { removed: true }
        break
      }
      case 'mute_track': {
        const roomName = requiredString(payload.roomName, 'Room name')
        const identity = requiredString(payload.identity, 'Participant identity')
        const trackSid = requiredString(payload.trackSid, 'Track SID')
        if (typeof payload.muted !== 'boolean') throw new Error('A mute state is required.')
        await api.room.mutePublishedTrack(roomName, identity, trackSid, payload.muted)
        mutation = true
        auditDetails = { roomName, identity, trackSid, muted: payload.muted }
        data = { muted: payload.muted }
        break
      }
      case 'end_room': {
        const roomName = requiredString(payload.roomName, 'Room name')
        await api.room.deleteRoom(roomName)
        mutation = true
        auditDetails = { roomName }
        data = { ended: true }
        break
      }
      case 'stop_egress': {
        const egressId = requiredString(payload.egressId, 'Egress ID')
        await api.egress.stopEgress(egressId)
        mutation = true
        auditDetails = { egressId }
        data = { stopped: true }
        break
      }
      case 'delete_ingress': {
        const ingressId = requiredString(payload.ingressId, 'Ingress ID')
        await api.ingress.deleteIngress(ingressId)
        mutation = true
        auditDetails = { ingressId }
        data = { deleted: true }
        break
      }
      default:
        return json({ ok: false, error: 'Unsupported LiveKit administration action.' }, 400)
    }

    if (mutation) {
      const { error: auditError } = await admin.from('tikora_admin_audit_log').insert({
        actor_user_id: authData.user.id,
        action: 'livekit_' + action,
        details: auditDetails,
      })
      if (auditError) return json({ ok: false, error: 'LiveKit action completed but its audit record could not be saved. Contact the platform owner.' }, 500)
    }
    return json({ ok: true, data })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'LiveKit administration request failed.'
    const status = /not configured/i.test(message) ? 503 : 400
    return json({ ok: false, code: status === 503 ? 'livekit_not_configured' : 'livekit_operation_failed', error: message }, status)
  }
})
