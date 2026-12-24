import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'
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
const userIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function participantUserId(participant: { identity: string; metadata?: string }): string {
  try {
    const metadata = JSON.parse(participant.metadata || '{}') as { userId?: unknown }
    if (typeof metadata.userId === 'string' && userIdPattern.test(metadata.userId)) return metadata.userId
  } catch {
    // Tokens issued before session-scoped identities used the account UUID directly.
  }
  return participant.identity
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

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !livekitUrl || isPlaceholderCredential(livekitUrl) || isPlaceholderCredential(livekitApiKey) || isPlaceholderCredential(livekitApiSecret)) {
    return jsonResponse({ error: 'Participant management service is not configured' }, 503)
  }

  let livekitHttpEndpoint: string
  try {
    livekitHttpEndpoint = liveKitHttpUrl(livekitUrl)
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : 'Invalid LiveKit server URL.' }, 503)
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return jsonResponse({ error: 'Invalid session' }, 401)

  let body: { action?: 'remove-participant' | 'remove-viewer' | 'ban-viewer' | 'end-room'; roomName?: string; participantIdentity?: string; reason?: string }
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
  if (body.action !== 'end-room' && !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(participantIdentity)) {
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

  if (body.action === 'remove-viewer' || body.action === 'ban-viewer') {
    if (!isHost) return jsonResponse({ error: 'Only the LIVE host can moderate viewers' }, 403)
    if (participantIdentity === room.host_id) {
      return jsonResponse({ error: 'The LIVE host cannot be moderated as a viewer' }, 400)
    }
    const reason = body.reason?.trim() || 'Host moderation'
    if (reason.length > 240) return jsonResponse({ error: 'Moderation reason must be 240 characters or fewer' }, 400)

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
    if (cohostError || guestError) return jsonResponse({ error: 'Unable to verify viewer role' }, 500)
    if (cohost?.role === 'co_host' || guest) {
      return jsonResponse({ error: 'A Co-Host or Multi-Guest participant must be removed through participant management' }, 400)
    }

    const roomService = new RoomServiceClient(livekitHttpEndpoint, livekitApiKey, livekitApiSecret)
    let viewerSessions: Array<{ identity: string; metadata?: string }> = []
    try {
      const connected = await roomService.listParticipants(roomName)
      viewerSessions = connected.filter((participant) => participantUserId(participant) === participantIdentity)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'LiveKit participant lookup failed'
      return jsonResponse({ error: 'Unable to verify connected viewer: ' + message }, 502)
    }
    if (viewerSessions.length === 0) {
      return jsonResponse({ error: 'Viewer is not currently connected to this LIVE room' }, 404)
    }

    const isBan = body.action === 'ban-viewer'
    if (isBan) {
      const { error: banError } = await admin.from('live_room_viewer_bans').upsert({
        room_id: room.id,
        user_id: participantIdentity,
        banned_by: actorId,
        reason,
      }, { onConflict: 'room_id,user_id' })
      if (banError) return jsonResponse({ error: 'Viewer ban could not be saved: ' + banError.message }, 500)
    }

    const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000))
    const disconnectResults = await Promise.allSettled(viewerSessions.map((participant) =>
      roomService.removeParticipant(roomName, participant.identity, { revokeTokenTs })
    ))
    const disconnectFailures = disconnectResults.filter((result) => result.status === 'rejected').length
    if (disconnectFailures > 0) {
      return jsonResponse({
        error: isBan
          ? 'Viewer ban is saved and database access is revoked, but LiveKit could not disconnect every active session.'
          : 'LiveKit could not disconnect every active session for this viewer.',
        accessRevoked: isBan,
        disconnectedSessions: viewerSessions.length - disconnectFailures,
        failedSessions: disconnectFailures,
      }, 502)
    }

    return jsonResponse({
      removed: true,
      viewerBanned: isBan,
      participantIdentity,
      disconnectedSessions: viewerSessions.length,
    })
  }

  if (body.action === 'end-room') {
    if (!isHost) return jsonResponse({ error: 'Only the LIVE host can end this room' }, 403)
    const { error: endError } = await admin.from('live_rooms').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', room.id).eq('host_id', actorId)
    if (endError) return jsonResponse({ error: 'LIVE room status could not be ended: ' + endError.message }, 400)
    try {
      const roomService = new RoomServiceClient(livekitHttpEndpoint, livekitApiKey, livekitApiSecret)
      const connected = await roomService.listParticipants(roomName)
      const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000))
      const results = await Promise.allSettled(connected.map((participant) => roomService.removeParticipant(roomName, participant.identity, { revokeTokenTs })))
      await roomService.deleteRoom(roomName)
      const failures = results.filter((result) => result.status === 'rejected').length
      return jsonResponse({ ended: true, disconnected: failures === 0, participantCount: connected.length, failures })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'LiveKit room cleanup failed'
      return jsonResponse({ ended: true, disconnected: false, error: 'Tikora room ended but LiveKit cleanup was incomplete: ' + message })
    }
  }
  if (body.action && body.action !== 'remove-participant') return jsonResponse({ error: 'Unsupported participant-management action' }, 400)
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

  // Clear only the active battle roster; retain completed battle history.
  const { data: activeBattles, error: activeBattlesError } = await admin.from('live_battles')
    .select('id')
    .eq('room_id', room.id)
    .eq('status', 'active')
  if (activeBattlesError) {
    return jsonResponse({ error: 'Could not verify active battle membership; participant access was not changed' }, 500)
  }
  if (activeBattles?.length) {
    const { error: battleParticipantError } = await admin.from('live_battle_participants')
      .delete()
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
      .in('battle_id', activeBattles.map((battle) => battle.id))
    if (battleParticipantError) {
      return jsonResponse({ error: 'Could not clear battle membership; participant access was not changed' }, 500)
    }
  }

  // Revoke the participant's database authorization before disconnecting media.
  if (isCohost) {
    const { error: cohostRemovalError } = await admin.from('live_participants')
      .delete()
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
      .eq('role', 'co_host')
    if (cohostRemovalError) {
      return jsonResponse({ error: 'Could not revoke Co-Host access; participant remains connected' }, 500)
    }
  }
  if (isGuest) {
    const { error: guestRemovalError } = await admin.from('live_guest_participants')
      .delete()
      .eq('room_id', room.id)
      .eq('user_id', participantIdentity)
    if (guestRemovalError) {
      return jsonResponse({ error: 'Could not revoke Multi-Guest access; participant remains connected' }, 500)
    }
  }

  // Also disconnect an already-published participant from the LiveKit room.
  try {
    const roomService = new RoomServiceClient(livekitHttpEndpoint, livekitApiKey, livekitApiSecret)
    const connected = await roomService.listParticipants(roomName)
    const participantSessions = connected.filter((participant) => participantUserId(participant) === participantIdentity)
    const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000))
    const disconnectResults = await Promise.allSettled(participantSessions.map((participant) =>
      roomService.removeParticipant(roomName, participant.identity, { revokeTokenTs })
    ))
    if (disconnectResults.some((result) => result.status === 'rejected')) {
      throw new Error('LiveKit could not disconnect every active session for this participant.')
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
