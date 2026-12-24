import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'

const HOST_ABSENCE_GRACE_MS = 10 * 60 * 1000

function getSupabaseAdminKey(): string | undefined {
  const configuredSecretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (configuredSecretKeys) {
    try {
      const keyMap = JSON.parse(configuredSecretKeys) as Record<string, unknown>;
      const defaultSecret = keyMap.default;
      if (typeof defaultSecret === 'string' && defaultSecret.trim()) return defaultSecret;
      const availableSecret = Object.values(keyMap).find(
        (value) => typeof value === 'string' && value.trim().length > 0,
      );
      if (typeof availableSecret === 'string') return availableSecret;
    } catch {
      // Retain compatibility with the legacy injected key during migration.
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? undefined;
}

function isPlaceholderCredential(value: string | null | undefined): boolean {
  const normalized = value?.trim() ?? '';
  if (!normalized) return true;
  return /^(?:replace[-_ ]with|your[-_ ]|placeholder|change[-_ ]?me|todo|example|generated[-_ ]in[-_ ]render)/i.test(normalized) ||
    /^<[^>]+>$/.test(normalized);
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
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


function participantUserId(participant: { identity: string; metadata?: string }): string {
  try {
    const metadata = JSON.parse(participant.metadata || '{}') as { userId?: unknown }
    if (typeof metadata.userId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(metadata.userId)) {
      return metadata.userId
    }
  } catch {
    // Legacy participant tokens used the account UUID as the LiveKit identity.
  }
  return participant.identity
}

function isLiveKitRoomMissing(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /(?:requested\s+)?room\s+(?:does not exist|not found)|room_not_found/i.test(message)
}


Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const secret = request.headers.get('x-tikora-cleanup-token') ?? ''
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = getSupabaseAdminKey()
  const livekitUrl = Deno.env.get('LIVEKIT_URL')
  const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY')
  const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET')

  if (!secret) return json({ error: 'Unauthorized' }, 401)
  if (!supabaseUrl || !serviceRoleKey || !livekitUrl || isPlaceholderCredential(livekitApiKey) || isPlaceholderCredential(livekitApiSecret)) {
    return json({ error: 'LIVE room cleanup is not configured' }, 503)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authorized, error: authorizationError } = await admin.rpc(
    'verify_tikora_live_room_cleanup_secret',
    { p_secret: secret },
  )
  if (authorizationError) {
    console.error('Could not verify LIVE cleanup authorization:', authorizationError.message)
    return json({ error: 'LIVE cleanup authorization is unavailable' }, 503)
  }
  if (authorized !== true) return json({ error: 'Unauthorized' }, 401)

  const livekit = new RoomServiceClient(liveKitHttpUrl(livekitUrl), livekitApiKey, livekitApiSecret)
  let providerRooms
  try {
    providerRooms = await livekit.listRooms()
  } catch (error) {
    console.error('LiveKit room inventory failed:', error instanceof Error ? error.message : 'Unknown error')
    return json({ error: 'LiveKit room inventory is unavailable; no database rooms were changed' }, 503)
  }

  const providerRoomNames = new Set((providerRooms ?? []).map((room) => room.name))
  const { data: rooms, error: readError } = await admin
    .from('live_rooms')
    .select('id, room_name, host_id, started_at, created_at, last_host_seen_at')
    .eq('status', 'live')
    .order('created_at', { ascending: true })
    .limit(500)

  if (readError) {
    console.error('Could not read active Tikora LIVE rooms:', readError.message)
    return json({ error: 'Could not read active LIVE rooms' }, 500)
  }

  let ended = 0
  let hostGraceActive = 0
  let hostsSeen = 0
  const failures: string[] = []
  const now = Date.now()

  for (const room of rooms ?? []) {
    let providerRoomExists = providerRoomNames.has(room.room_name)

    if (providerRoomExists) {
      let participants
      try {
        participants = await livekit.listParticipants(room.room_name)
      } catch (error) {
        if (isLiveKitRoomMissing(error)) {
          // LiveKit can close the room between listRooms and listParticipants.
          // Treat it as absent and preserve the host's ten-minute reconnect grace.
          providerRoomExists = false
        } else {
          // Do not end a database room on an uncertain provider response.
          console.error('Could not inspect LiveKit participants:', room.room_name, error instanceof Error ? error.message : 'Unknown error')
          failures.push(room.room_name)
          continue
        }
      }

      const connectedParticipants = participants ?? []
      const hostConnected = connectedParticipants.some((participant) => participantUserId(participant) === room.host_id)
      if (hostConnected) hostsSeen++

      // Keep the room's lease fresh whenever LiveKit confirms any participant
      // is connected. This preserves a broadcast if the host temporarily
      // disconnects while co-hosts or viewers remain, and starts the ten-minute
      // reconnect grace period when the last participant leaves.
      if (connectedParticipants.length > 0) {
        const { error } = await admin.from('live_rooms')
          .update({ last_host_seen_at: new Date(now).toISOString() })
          .eq('id', room.id)
          .eq('status', 'live')
        if (error) {
          console.error('Could not refresh active LIVE room lease:', room.room_name, error.message)
          failures.push(room.room_name)
        } else if (!hostConnected) {
          console.info('Preserving Tikora LIVE room while participants remain connected:', room.room_name, connectedParticipants.length)
        }
        continue
      }
    }

    // LiveKit may remove an empty room as soon as its last participant drops.
    // Treat a missing provider room exactly like a temporarily absent host:
    // allow the host's ten-minute reconnect window before ending Tikora LIVE.
    const lastSeen = room.last_host_seen_at ?? room.started_at ?? room.created_at
    const absentForMs = now - new Date(lastSeen).getTime()
    if (!Number.isFinite(absentForMs) || absentForMs < HOST_ABSENCE_GRACE_MS) {
      hostGraceActive++
      continue
    }

    // Older rooms may not have a host lease because the initial publisher token
    // was issued while the database row was still scheduled. When no lease
    // exists, started_at (or created_at) is the bounded fallback, but the room
    // is ended only after LiveKit confirms that no participants remain.

    // Compare-and-set the exact activity timestamp read above. A host token
    // request refreshes last_host_seen_at before it can reconnect; if that
    // happens after this cleanup snapshot, this update affects zero rows.
    // End the DB row first so a token request cannot pass the live-status check
    // while cleanup is deleting the provider room.
    const staleBefore = new Date(now - HOST_ABSENCE_GRACE_MS).toISOString()
    let endQuery = admin.from('live_rooms')
      .update({ status: 'ended', ended_at: new Date(now).toISOString() })
      .eq('id', room.id)
      .eq('status', 'live')

    if (room.last_host_seen_at) {
      endQuery = endQuery
        .eq('last_host_seen_at', room.last_host_seen_at)
        .lt('last_host_seen_at', staleBefore)
    } else if (room.started_at) {
      endQuery = endQuery
        .is('last_host_seen_at', null)
        .lt('started_at', staleBefore)
    } else {
      endQuery = endQuery
        .is('last_host_seen_at', null)
        .lt('created_at', staleBefore)
    }

    const { data: endedRoom, error: updateError } = await endQuery
      .select('id')
      .maybeSingle()

    if (updateError) {
      console.error('Could not mark stale LIVE room ended:', room.room_name, updateError.message)
      failures.push(room.room_name)
      continue
    }
    if (!endedRoom) {
      // Activity changed or another worker already ended the row. A later
      // pass can safely re-evaluate it using a fresh snapshot.
      hostGraceActive++
      continue
    }

    if (providerRoomExists) {
      try {
        await livekit.deleteRoom(room.room_name)
      } catch (error) {
        console.error('Database room ended but stale LiveKit room cleanup failed:', room.room_name, error instanceof Error ? error.message : 'Unknown error')
        failures.push(room.room_name)
        continue
      }
    }
    ended++
    console.info(
      'Automatically ended stale Tikora LIVE room:',
      room.room_name,
      providerRoomExists ? 'no_livekit_participants_after_ten_minute_grace' : 'livekit_room_missing_after_ten_minute_grace',
    )
  }

  return json({
    success: failures.length === 0,
    checked: rooms?.length ?? 0,
    ended,
    hostsSeen,
    hostGraceActive,
    failures,
  }, failures.length ? 207 : 200)
})
