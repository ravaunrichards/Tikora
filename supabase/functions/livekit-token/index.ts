import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { AccessToken, RoomServiceClient } from 'npm:livekit-server-sdk@2.20.2'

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

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization')
  if (!authorization) return jsonResponse({ error: 'Authorization required' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const livekitUrl = Deno.env.get('LIVEKIT_URL')
  const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY')
  const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET')

  if (!supabaseUrl || !supabaseAnonKey || !livekitUrl || !livekitApiKey || !livekitApiSecret) {
    return jsonResponse({ error: 'LiveKit token service is not configured' }, 503)
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) return jsonResponse({ error: 'Invalid session' }, 401)

  let body: { action?: 'token' | 'remove-participant' | 'end-room'; roomName?: string; canPublish?: boolean; participantIdentity?: string; participantRole?: 'co_host' | 'guest' }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400)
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

  if (body.action === 'end-room') {
    if (room.host_id !== authData.user.id) return jsonResponse({ error: 'Only the LIVE host can end this room' }, 403)
    const { error: endError } = await supabase.from('live_rooms')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', room.id)
      .eq('host_id', authData.user.id)
    if (endError) return jsonResponse({ error: 'LIVE room status could not be ended: ' + endError.message }, 400)

    try {
      const roomService = new RoomServiceClient(livekitUrl, livekitApiKey, livekitApiSecret)
      const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000))
      const connectedParticipants = await roomService.listParticipants(roomName)
      await Promise.allSettled(connectedParticipants.map((participant) =>
        roomService.removeParticipant(roomName, participant.identity, { revokeTokenTs }),
      ))
      await roomService.deleteRoom(roomName)
      return jsonResponse({ ended: true, disconnected: true, participantCount: connectedParticipants.length })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'LiveKit room cleanup failed'
      return jsonResponse({ ended: true, disconnected: false, error: 'The Tikora room is ended, but LiveKit could not confirm all participants disconnected: ' + message })
    }
  }

  if (body.action === 'remove-participant') {
    if (room.host_id !== authData.user.id) return jsonResponse({ error: 'Only the LIVE host can remove a participant' }, 403)
    const participantIdentity = body.participantIdentity?.trim() ?? ''
    const participantRole = body.participantRole
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(participantIdentity) || participantIdentity === room.host_id) {
      return jsonResponse({ error: 'Invalid participant identity' }, 400)
    }
    if (participantRole === 'guest') {
      const { data: membership, error: membershipError } = await supabase
        .from('live_guest_participants')
        .select('user_id')
        .eq('room_id', room.id)
        .eq('user_id', participantIdentity)
        .maybeSingle()
      if (membershipError) return jsonResponse({ error: 'Unable to verify Multi-Guest membership' }, 500)
      if (!membership) return jsonResponse({ error: 'This user is not a Multi-Guest participant in this LIVE' }, 404)
      const { error } = await supabase.rpc('remove_tikora_live_guest', {
        p_room_id: room.id,
        p_guest_user: participantIdentity,
      })
      if (error) return jsonResponse({ error: 'Multi-Guest access could not be removed: ' + error.message }, 400)
    } else if (participantRole === 'co_host') {
      const { data: membership, error: membershipError } = await supabase
        .from('live_participants')
        .select('user_id')
        .eq('room_id', room.id)
        .eq('user_id', participantIdentity)
        .eq('role', 'co_host')
        .maybeSingle()
      if (membershipError) return jsonResponse({ error: 'Unable to verify Co-host membership' }, 500)
      if (!membership) return jsonResponse({ error: 'This user is not a Co-host in this LIVE' }, 404)
      const { error } = await supabase.rpc('remove_tikora_live_cohost', {
        p_room_id: room.id,
        p_cohost_user: participantIdentity,
      })
      if (error) return jsonResponse({ error: 'Co-host access could not be removed: ' + error.message }, 400)
    } else {
      return jsonResponse({ error: 'Choose either a Co-host or Multi-Guest role to remove' }, 400)
    }

    let disconnected = false
    try {
      const roomService = new RoomServiceClient(livekitUrl, livekitApiKey, livekitApiSecret)
      await roomService.removeParticipant(roomName, participantIdentity, {
        revokeTokenTs: BigInt(Math.floor(Date.now() / 1000)),
      })
      disconnected = true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'LiveKit participant removal failed'
      if (!message.toLowerCase().includes('participant does not exist')) {
        return jsonResponse({ removed: true, roleRemoved: true, disconnected: false, error: 'Tikora access was removed, but LiveKit could not confirm disconnection: ' + message })
      }
    }

    return jsonResponse({ removed: true, disconnected, participantRole, tokenRevocationRequested: true })
  }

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

  const role = isHost ? 'host' : isCohost ? 'co_host' : isGuest ? 'guest' : 'viewer'

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: authData.user.id,
    ttl: '10m',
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