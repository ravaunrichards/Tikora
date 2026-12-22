import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { AccessToken, RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'

function isPlaceholderCredential(value: string | null | undefined): boolean {
  const normalized = value?.trim() ?? ''
  if (!normalized) return true
  return /^(?:replace[-_ ]with|your[-_ ]|placeholder|change[-_ ]?me|todo|example|generated[-_ ]in[-_ ]render)/i.test(normalized) || /^<[^>]+>$/.test(normalized)
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
function livekitHttpUrl(value: string): string {
  let endpoint: URL
  try { endpoint = new URL(value.trim()) } catch { throw new Error('LIVEKIT_URL is not a valid URL.') }
  if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
  else if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
  if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') throw new Error('LIVEKIT_URL must use a secure endpoint.')
  return endpoint.toString().replace(/\/$/, '')
}
function livekitWebSocketUrl(value: string): string {
  let endpoint = new URL(value.trim())
  if (endpoint.protocol === 'https:') endpoint.protocol = 'wss:'
  else if (endpoint.protocol === 'http:') endpoint.protocol = 'ws:'
  if (endpoint.protocol !== 'wss:' && endpoint.protocol !== 'ws:') throw new Error('LIVEKIT_URL must use wss://.')
  return endpoint.toString().replace(/\/$/, '')
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authentication required.' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const livekitUrl = Deno.env.get('LIVEKIT_URL') ?? ''
  const apiKey = Deno.env.get('LIVEKIT_API_KEY')
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET')
  if (!supabaseUrl || !anonKey || isPlaceholderCredential(livekitUrl) || isPlaceholderCredential(apiKey) || isPlaceholderCredential(apiSecret)) {
    return json({ error: 'LiveKit test service is not configured. Check the three LIVEKIT_* Edge Function Secrets.' }, 503)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ error: 'Invalid or expired Tikora session.' }, 401)

  let body: { action?: string; roomName?: string }
  try { body = await request.json() } catch { return json({ error: 'Invalid JSON body.' }, 400) }
  const action = body.action ?? ''
  const roomName = body.roomName?.trim() ?? ''

  let server: RoomServiceClient
  let wsUrl: string
  try {
    server = new RoomServiceClient(livekitHttpUrl(livekitUrl), apiKey!, apiSecret!)
    wsUrl = livekitWebSocketUrl(livekitUrl)
    // Validate the key/secret pair against the provider before issuing any test token.
    await server.listRooms()
  } catch (error) {
    console.error('[livekit-test-session] Provider authentication failed:', error instanceof Error ? error.message : 'Unknown error')
    return json({ error: 'LiveKit rejected the configured credentials or server URL. Verify all three LIVEKIT_* secrets belong to the same LiveKit project.' }, 503)
  }

  if (action === 'create') {
    const name = 'tikora-test-' + crypto.randomUUID().toLowerCase()
    try {
      await server.createRoom({
        name,
        emptyTimeout: 180,
        maxParticipants: 20,
        metadata: JSON.stringify({ purpose: 'tikora-livekit-test', ownerId: authData.user.id }),
      })
      return issueToken(name, authData.user.id, apiKey!, apiSecret!, wsUrl, true)
    } catch (error) {
      console.error('[livekit-test-session] Test room creation failed:', error instanceof Error ? error.message : 'Unknown error')
      return json({ error: 'Could not create a LiveKit test room. Check the LiveKit room service and project permissions.' }, 503)
    }
  }

  if (action === 'join') {
    if (!/^tikora-test-[0-9a-f-]{36}$/i.test(roomName)) return json({ error: 'Invalid Tikora test room code.' }, 400)
    try {
      const rooms = await server.listRooms([roomName])
      const room = rooms.find((item) => item.name === roomName)
      if (!room || !room.metadata?.includes('"purpose":"tikora-livekit-test"')) return json({ error: 'Test room not found or already closed.' }, 404)
      return issueToken(roomName, authData.user.id, apiKey!, apiSecret!, wsUrl, false)
    } catch (error) {
      console.error('[livekit-test-session] Test room lookup failed:', error instanceof Error ? error.message : 'Unknown error')
      return json({ error: 'Could not verify the LiveKit test room.' }, 503)
    }
  }

  if (action === 'close') {
    if (!/^tikora-test-[0-9a-f-]{36}$/i.test(roomName)) return json({ error: 'Invalid Tikora test room code.' }, 400)
    try {
      const rooms = await server.listRooms([roomName])
      const room = rooms.find((item) => item.name === roomName)
      if (!room) return json({ success: true, closed: true })
      let metadata: { purpose?: string; ownerId?: string } = {}
      try { metadata = JSON.parse(room.metadata || '{}') } catch {}
      if (metadata.purpose !== 'tikora-livekit-test' || metadata.ownerId !== authData.user.id) return json({ error: 'Only the test room creator can end this room.' }, 403)
      await server.deleteRoom(roomName)
      return json({ success: true, closed: true, roomName })
    } catch (error) {
      console.error('[livekit-test-session] Test room cleanup failed:', error instanceof Error ? error.message : 'Unknown error')
      return json({ error: 'Could not close the LiveKit test room.' }, 503)
    }
  }

  return json({ error: 'Unsupported test action. Use create, join, or close.' }, 400)
})

async function issueToken(roomName: string, userId: string, apiKey: string, apiSecret: string, url: string, owner: boolean) {
  const token = new AccessToken(apiKey, apiSecret, {
    identity: userId + '-' + crypto.randomUUID().slice(0, 8),
    ttl: '30m',
    metadata: JSON.stringify({ purpose: 'tikora-livekit-test', userId }),
  })
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  })
  return json({ url, token: await token.toJwt(), roomName, owner })
}
