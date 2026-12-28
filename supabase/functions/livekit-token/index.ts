import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { AccessToken, TrackSource } from 'npm:livekit-server-sdk@2.21.0'
import { createLiveKitRoomService, getLiveKitProviderConfig } from '../_shared/livekit.ts'
import { resolveGameWaveAccess } from '../_shared/gamewave-access.mjs'
// The existing authenticated room membership records remain the only source of role authority.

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
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'LiveKit token service is not configured' }, 503)
  }

  let liveKitConfig
  try { liveKitConfig = getLiveKitProviderConfig() }
  catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : 'LiveKit provider is not configured.' }, 503)
  }
  const livekitUrl = liveKitConfig.url
  const livekitApiKey = liveKitConfig.apiKey
  const livekitApiSecret = liveKitConfig.apiSecret
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) return jsonResponse({ error: 'Invalid session' }, 401)

  let body: { roomName?: string; callId?: string; groupCallId?: string; gameWaveRoomId?: string; canPublish?: boolean; connectionId?: string; mediaSource?: 'web' | 'android_screen' }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400)
  }

  const mediaSource = body.mediaSource ?? 'web'
  if (mediaSource !== 'web' && mediaSource !== 'android_screen') {
    return jsonResponse({ error: 'Invalid LIVE media source' }, 400)
  }
  if (mediaSource === 'android_screen' && body.canPublish !== true) {
    return jsonResponse({ error: 'Android screen capture requires an authorized publisher session' }, 403)
  }

  const gameWaveRoomId = body.gameWaveRoomId?.trim() ?? ''
  if (gameWaveRoomId) {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    const expectedRoomName = 'gamewave-' + gameWaveRoomId
    if (!uuidPattern.test(gameWaveRoomId) || mediaSource !== 'android_screen' || body.roomName?.trim() !== expectedRoomName) {
      return jsonResponse({ error: 'Invalid GameWave native screen-capture request' }, 400)
    }

    const { data: gameWaveRoom, error: gameWaveRoomError } = await supabase
      .from('gamewave_rooms')
      .select('id, host_user_id, status')
      .eq('id', gameWaveRoomId)
      .maybeSingle()

    if (gameWaveRoomError) {
      console.error('[livekit-token] GameWave room lookup failed:', gameWaveRoomError.message)
      return jsonResponse({ error: 'Unable to verify GameWave room access' }, 503)
    }
    if (!gameWaveRoom || !['open', 'playing'].includes(gameWaveRoom.status)) {
      return jsonResponse({ error: 'GameWave room is not active' }, 404)
    }

    const { data: membership, error: membershipError } = await supabase
      .from('gamewave_room_members')
      .select('role, state')
      .eq('room_id', gameWaveRoomId)
      .eq('user_id', authData.user.id)
      .maybeSingle()

    if (membershipError) {
      console.error('[livekit-token] GameWave membership lookup failed:', membershipError.message)
      return jsonResponse({ error: 'Unable to verify GameWave membership' }, 503)
    }
    if (!membership || membership.state !== 'connected') {
      return jsonResponse({ error: 'Join the GameWave room before sharing gameplay' }, 403)
    }

    const isGameWaveHost = gameWaveRoom.host_user_id === authData.user.id && membership.role === 'host'
    if (!isGameWaveHost) {
      if (membership.role !== 'player' && membership.role !== 'spectator') {
        return jsonResponse({ error: 'GameWave participant role is not allowed to publish screen capture' }, 403)
      }
      const { data: mediaPermissions, error: permissionError } = await supabase
        .from('gamewave_room_media_permissions')
        .select('allow_screen_share')
        .eq('room_id', gameWaveRoomId)
        .eq('user_id', authData.user.id)
        .maybeSingle()

      if (permissionError) {
        console.error('[livekit-token] GameWave screen permission lookup failed:', permissionError.message)
        return jsonResponse({ error: 'Unable to verify GameWave screen-share permission' }, 503)
      }
      if (mediaPermissions?.allow_screen_share !== true) {
        return jsonResponse({ error: 'The GameWave host has not allowed your screen sharing' }, 403)
      }
    }

    const connectionId = body.connectionId?.trim() || crypto.randomUUID()
    if (!uuidPattern.test(connectionId)) return jsonResponse({ error: 'Invalid LIVE connection ID' }, 400)
    const participantIdentity = authData.user.id + '-' + connectionId
    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: participantIdentity,
      ttl: '45m',
      metadata: JSON.stringify({
        role: membership.role,
        userId: authData.user.id,
        connectionId,
        gameWaveRoomId,
        mediaSource: 'gamewave_android_screen',
      }),
    })
    token.addGrant({
      roomJoin: true,
      room: expectedRoomName,
      canPublish: true,
      canPublishSources: [TrackSource.SCREEN_SHARE],
      canPublishData: false,
      canSubscribe: false,
    })
    return jsonResponse({ url: livekitUrl, token: await token.toJwt() })
  }

  const callId = body.callId?.trim() ?? ''
  const groupCallId = body.groupCallId?.trim() ?? ''
  if (callId && groupCallId) {
    return jsonResponse({ error: 'Choose a one-to-one call or a group call, not both' }, 400)
  }

  if (groupCallId) {
    if (mediaSource !== 'web') {
      return jsonResponse({ error: 'Native screen capture is not enabled for group calls yet' }, 400)
    }
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(groupCallId)) {
      return jsonResponse({ error: 'Invalid group call ID' }, 400)
    }

    const { data: groupCall, error: groupCallError } = await supabase
      .from('tikora_group_calls')
      .select('id, host_id, status, room_name, call_type')
      .eq('id', groupCallId)
      .maybeSingle()

    if (groupCallError || !groupCall) {
      return jsonResponse({ error: 'Group call not found or no longer available' }, 404)
    }

    const { data: membership, error: membershipError } = await supabase
      .from('tikora_group_call_participants')
      .select('participant_role, status')
      .eq('call_id', groupCallId)
      .eq('user_id', authData.user.id)
      .maybeSingle()

    if (membershipError || !membership) {
      return jsonResponse({ error: 'You are not a participant in this group call' }, 403)
    }

    const { data: acceptedMembers, error: acceptedMembersError } = await supabase
      .from('tikora_group_call_participants')
      .select('user_id')
      .eq('call_id', groupCallId)
      .eq('status', 'accepted')

    if (acceptedMembersError || !acceptedMembers) {
      return jsonResponse({ error: 'Group call membership could not be verified' }, 503)
    }

    for (const member of acceptedMembers) {
      if (member.user_id === authData.user.id) continue
      const { data: blocked, error: blockCheckError } = await supabase.rpc('is_tikora_user_blocked', {
        p_peer_id: member.user_id,
      })
      if (blockCheckError || blocked) {
        return jsonResponse({ error: 'A blocked account is participating in this call' }, 403)
      }
    }

    const isHost = membership.participant_role === 'host' && groupCall.host_id === authData.user.id
    const isAcceptedMember = membership.participant_role === 'participant' && membership.status === 'accepted'
    const canJoin = isHost
      ? membership.status === 'accepted' && ['ringing', 'active'].includes(groupCall.status)
      : isAcceptedMember && groupCall.status === 'active'

    if (!canJoin || body.canPublish !== true) {
      return jsonResponse({ error: 'Accept the group call invitation before joining the media room' }, 403)
    }

    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: authData.user.id,
      ttl: '45m',
      metadata: JSON.stringify({
        role: isHost ? 'group_host' : 'group_participant',
        groupCallId: groupCall.id,
        callType: groupCall.call_type,
      }),
    })
    token.addGrant({
      roomJoin: true,
      room: groupCall.room_name,
      canPublish: true,
      canSubscribe: true,
    })
    return jsonResponse({ url: livekitUrl, token: await token.toJwt() })
  }

  if (callId) {
    if (mediaSource !== 'web') return jsonResponse({ error: 'Native screen capture is only available for LIVE rooms' }, 400)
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
  const gameWaveAccess = resolveGameWaveAccess({ isHost, isCohost, isAcceptedGuest: isGuest })
  // A host may obtain the initial publisher token for a scheduled room.
  // No viewer, co-host or guest may join until the host publishes status=live.
  const hostMayInitialize = room.status === 'scheduled' && isHost && body.canPublish === true
  if (room.status !== 'live' && !hostMayInitialize) {
    return jsonResponse({ error: 'Live room not found or no longer active' }, 404)
  }

  // Refresh the host lease before contacting LiveKit. Cleanup uses this exact
  // timestamp as a compare-and-set guard, so a concurrent reconnect wins over
  // a stale cleanup snapshot. Never issue a publisher token if cleanup ended it.
  if (isHost && body.canPublish === true && room.status === 'live') {
    const { data: hostHeartbeat, error: heartbeatError } = await supabase
      .rpc('touch_tikora_live_room_host', { p_room_id: room.id })

    if (heartbeatError) {
      console.error('[livekit-token] Could not refresh host activity:', heartbeatError.message)
      return jsonResponse({ error: 'Unable to confirm the LIVE room is still active. Please retry.' }, 503)
    }
    if (hostHeartbeat !== true) {
      return jsonResponse({ error: 'This LIVE room ended while reconnecting. Start a new LIVE session.' }, 409)
    }
  }

  // The room row is already subject to the user's RLS audience check:
  // authenticated viewers may subscribe, but only accepted room members publish.
  if (body.canPublish === true && !gameWaveAccess.canPublishLiveMedia) {
    return jsonResponse({ error: 'Accept a Co-host or Multi-Guest invitation before publishing' }, 403)
  }

  // Verify the server-side credential pair before issuing a publisher token.
  // AccessToken.toJwt() can sign locally even when the provider will reject
  // the API key/secret, which otherwise makes the endpoint appear healthy.
  if (body.canPublish === true) {
    try {
      const livekitAdmin = createLiveKitRoomService(liveKitConfig)
      const providerRooms = await livekitAdmin.listRooms()
      if (!providerRooms.some((providerRoom) => providerRoom.name === roomName)) {
        try {
          // Give an empty room a ten-minute reconnect/idle window. This does
          // not evict connected participants; LiveKit only applies it while
          // the room has no participants.
          await livekitAdmin.createRoom({
            name: roomName,
            emptyTimeout: 10 * 60,
            departureTimeout: 60,
          })
        } catch (createError) {
          // Another publisher may have created the room between list/create.
          const refreshedRooms = await livekitAdmin.listRooms()
          if (!refreshedRooms.some((providerRoom) => providerRoom.name === roomName)) throw createError
        }
      }
    } catch (error) {
      console.error('[livekit-token] LiveKit provider authentication failed:', error instanceof Error ? error.message : 'Unknown provider error')
      return jsonResponse({
        error: 'LiveKit rejected the configured server credentials. Confirm LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET all belong to the same LiveKit Cloud project in Supabase Edge Function Secrets.',
      }, 503)
    }
  }

  const role = gameWaveAccess.role
  const connectionId = body.connectionId?.trim() || crypto.randomUUID()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(connectionId)) {
    return jsonResponse({ error: 'Invalid LIVE connection ID' }, 400)
  }
  const participantIdentity = authData.user.id + '-' + connectionId

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: participantIdentity,
    ttl: '45m',
    metadata: JSON.stringify({ role, userId: authData.user.id, connectionId, mediaSource }),
  })

  if (mediaSource === 'android_screen') {
    // A companion Android capture connection may publish only screen video.
    // It cannot publish microphone/camera/data or subscribe to room media.
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canPublishSources: [TrackSource.SCREEN_SHARE],
      canPublishData: false,
      canSubscribe: false,
    })
  } else {
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: body.canPublish === true && gameWaveAccess.canPublishLiveMedia,
      canSubscribe: true,
    })
  }

  return jsonResponse({ url: livekitUrl, token: await token.toJwt() })
})