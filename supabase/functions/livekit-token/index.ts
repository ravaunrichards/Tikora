import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { AccessToken, RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function liveKitHttpUrl(value: string): string {
  let endpoint: URL
  try { endpoint = new URL(value.trim()) }
  catch { throw new Error('LIVEKIT_URL is not a valid URL.') }
  if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
  else if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
  if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') {
    throw new Error('LIVEKIT_URL must use a secure wss:// or https:// endpoint.')
  }
  return endpoint.toString().replace(/\/$/, '')
}

function liveKitWebSocketUrl(value: string): string {
  let endpoint: URL
  try { endpoint = new URL(value.trim()) }
  catch { throw new Error('LIVEKIT_URL is not a valid URL.') }
  if (endpoint.protocol === 'https:') endpoint.protocol = 'wss:'
  else if (endpoint.protocol === 'http:') endpoint.protocol = 'ws:'
  if (endpoint.protocol !== 'wss:' && endpoint.protocol !== 'ws:') {
    throw new Error('LIVEKIT_URL must use wss:// (or ws:// for local development).')
  }
  return endpoint.toString().replace(/\/$/, '')
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization')
  if (!authorization) return jsonResponse({ error: 'Authorization required' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const livekitUrlRaw = Deno.env.get('LIVEKIT_URL')
  const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY')
  const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET')

  if (!supabaseUrl || !supabaseAnonKey || !livekitUrlRaw || isPlaceholderCredential(livekitApiKey) || isPlaceholderCredential(livekitApiSecret)) {
    return jsonResponse({ error: 'LiveKit token service is not configured' }, 503)
  }

  let livekitUrl: string
  try { livekitUrl = liveKitWebSocketUrl(livekitUrlRaw) }
  catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : 'Invalid LiveKit server URL.' }, 503)
  }
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) return jsonResponse({ error: 'Invalid session' }, 401)

  let body: { roomName?: string; callId?: string; canPublish?: boolean }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400)
  }

  const callId = body.callId?.trim() ?? ''
  if (callId) {
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(callId)) {
      return jsonResponse({ error: 'Invalid call ID' }, 400)
    }
    const { data: call, error: callError } = await supabase
      .from('tikora_calls')
      .select('id, caller_id, callee_id, status, room_name, call_type')
      .eq('id', callId)
      .maybeSingle()

    if (callError || !call) return jsonResponse({ error: 'Call not found or no longer available' }, 404)
    if (![call.caller_id, call.callee_id].includes(authData.user.id)) {
      return jsonResponse({ error: 'You are not a participant in this call' }, 403)
    }
    const isCaller = call.caller_id === authData.user.id
    const canJoin = call.status === 'accepted' || (call.status === 'ringing' && isCaller)
    if (!canJoin || body.canPublish !== true) {
      return jsonResponse({ error: 'Only the caller may join while ringing; the recipient must answer first' }, 403)
    }

    const role = isCaller ? 'caller' : 'callee'
    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: authData.user.id,
      ttl: '45m',
      metadata: JSON.stringify({ role, callId: call.id, callType: call.call_type }),
    })
    token.addGrant({
      roomJoin: true,
      room: call.room_name,
      canPublish: true,
      canSubscribe: true,
    })
    return jsonResponse({ url: livekitUrl, token: await token.toJwt() })
  }

  const roomName = body.roomName?.trim() ?? ''
  if (!/^[a-zA-Z0-9_-]{3,90}$/.test(roomName)) {
    return jsonResponse({ error: 'Invalid room name' }, 400)
  }

  const { data: room, error: roomError } = await supabase
    .from('live_rooms')
    .select('id, host_id, status')
    .eq('room_name', roomName)
    .eq('status', 'live')
    .maybeSingle()

  if (roomError || !room) return jsonResponse({ error: 'Live room not found or no longer active' }, 404)

  const { data: participant, error: participantError } = await supabase
    .from('live_participants')
    .select('role')
    .eq('room_id', room.id)
    .eq('user_id', authData.user.id)
    .maybeSingle()

  if (participantError) return jsonResponse({ error: 'Unable to verify host or co-host membership' }, 500)

  const { data: guestParticipant, error: guestError } = await supabase
    .from('live_guest_participants')
    .select('user_id')
    .eq('room_id', room.id)
    .eq('user_id', authData.user.id)
    .maybeSingle()

  if (guestError) return jsonResponse({ error: 'Unable to verify Multi-Guest membership' }, 500)

  const isHost = room.host_id === authData.user.id
  const isCohost = participant?.role === 'co_host'
  const isGuest = Boolean(guestParticipant)
  const publishAuthorized = isHost || isCohost || isGuest

  // The room row is already subject to the user's RLS audience check:
  // authenticated viewers may subscribe, but only accepted room members publish.
  if (body.canPublish === true && !publishAuthorized) {
    return jsonResponse({ error: 'Accept a Co-host or Multi-Guest invitation before publishing' }, 403)
  }

  // Verify the server-side credential pair before issuing a publisher token.
  // AccessToken.toJwt() can sign locally even when the provider will reject
  // the API key/secret, which otherwise makes the endpoint appear healthy.
  if (body.canPublish === true) {
    try {
      const livekitAdmin = new RoomServiceClient(liveKitHttpUrl(livekitUrlRaw), livekitApiKey, livekitApiSecret)
      await livekitAdmin.listRooms()
    } catch (error) {
      console.error('[livekit-token] LiveKit provider authentication failed:', error instanceof Error ? error.message : 'Unknown provider error')
      return jsonResponse({
        error: 'LiveKit rejected the configured server credentials. Confirm LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET all belong to the same LiveKit Cloud project in Supabase Edge Function Secrets.',
      }, 503)
    }
  }

  const role = isHost ? 'host' : isCohost ? 'co_host' : isGuest ? 'guest' : 'viewer'

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: authData.user.id,
    ttl: '45m',
    metadata: JSON.stringify({ role }),
  })

  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: body.canPublish === true && publishAuthorized,
    canSubscribe: true,
  })

  return jsonResponse({ url: livekitUrl, token: await token.toJwt() })
})