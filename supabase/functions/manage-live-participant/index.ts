import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.20.2'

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
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const livekitUrl = Deno.env.get('LIVEKIT_URL')
  const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY')
  const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET')

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !livekitUrl || !livekitApiKey || !livekitApiSecret) {
    return jsonResponse({ error: 'Participant management service is not configured' }, 503)
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return jsonResponse({ error: 'Invalid session' }, 401)

  let body: { roomName?: string; participantIdentity?: string }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400)
  }

  const roomName = body.roomName?.trim() ?? ''
  const participantIdentity = body.participantIdentity?.trim() ?? ''
  if (!/^[a-zA-Z0-9_-]{3,90}$/.test(roomName)) {
    return jsonResponse({ error: 'Invalid room name' }, 400)
  }
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(participantIdentity)) {
    return jsonResponse({ error: 'Invalid participant identity' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: room, error: roomError } = await admin
    .from('live_rooms')
    .select('id, host_id, room_name')
    .eq('room_name', roomName)
    .eq('status', 'live')
    .maybeSingle()

  if (roomError) return jsonResponse({ error: 'Unable to verify LIVE room' }, 500)
  if (!room) return jsonResponse({ error: 'LIVE room is not active' }, 404)

  const actorId = authData.user.id
  const isHost = room.host_id === actorId
  const isSelfRemoval = participantIdentity === actorId

  if (!isHost && !isSelfRemoval) {
    return jsonResponse({ error: 'Only the LIVE host can remove another participant' }, 403)
  }
  if (participantIdentity === room.host_id) {
    return jsonResponse({ error: 'The LIVE host cannot be removed as a participant' }, 400)
  }

  const [{ data: cohost, error: cohostError }, { data: guest, error: guestError }] = await Promise.all([
    admin.from('live_participants')
      .select('role')
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
      .maybeSingle(),
    admin.from('live_guest_participants')
      .select('user_id')
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
      .maybeSingle(),
  ])

  if (cohostError || guestError) {
    return jsonResponse({ error: 'Unable to verify participant role' }, 500)
  }

  const isCohost = cohost?.role === 'co_host'
  const isGuest = Boolean(guest)
  if (!isCohost && !isGuest) {
    return jsonResponse({ error: 'This creator is not an active Co-Host or Multi-Guest participant' }, 404)
  }

  // Remove the database authorization first, so no new publishing token can be issued.
  if (isCohost) {
    const { error } = await admin.from('live_participants')
      .delete()
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
      .eq('role', 'co_host')
    if (error) return jsonResponse({ error: 'Could not remove Co-Host membership' }, 500)
  }
  if (isGuest) {
    const { error } = await admin.from('live_guest_participants')
      .delete()
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
    if (error) return jsonResponse({ error: 'Could not remove Multi-Guest membership' }, 500)

    await admin.from('live_guest_invitations')
      .update({ status: 'cancelled', responded_at: new Date().toISOString() })
      .eq('room_id', room.id)
      .eq('invited_user', participantIdentity)
      .eq('status', 'pending')
  }

  // Also disconnect an already-published participant from the LiveKit room.
  try {
    const roomService = new RoomServiceClient(livekitUrl, livekitApiKey, livekitApiSecret)
    const connected = await roomService.listParticipants(roomName)
    if (connected.some((participant) => participant.identity === participantIdentity)) {
      await roomService.removeParticipant(roomName, participantIdentity)
    }
  } catch {
    // Database membership is already revoked. Report the media-provider failure so
    // an operator can inspect it; the participant cannot mint another publish token.
    return jsonResponse({
      error: 'Database access was revoked, but LiveKit could not disconnect the active participant',
      accessRevoked: true,
    }, 502)
  }

  return jsonResponse({
    removed: true,
    role: isGuest ? 'guest' : 'co_host',
    participantIdentity,
  })
})
