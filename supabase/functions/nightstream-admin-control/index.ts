import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { createLiveKitRoomService, getLiveKitProviderConfig } from '../_shared/livekit.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const authorization = request.headers.get('Authorization')
  const url = Deno.env.get('SUPABASE_URL')
  const anon = Deno.env.get('SUPABASE_ANON_KEY')
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!authorization || !url || !anon || !service) return json({ error: 'Nightstream admin service is not configured' }, 503)

  const caller = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } })
  const { data: auth, error: authError } = await caller.auth.getUser()
  if (authError || !auth.user) return json({ error: 'Valid sign-in required' }, 401)
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: owner, error: ownerError } = await admin.from('tikora_admins').select('user_id')
    .eq('user_id', auth.user.id).eq('role', 'super_admin').maybeSingle()
  if (ownerError) return json({ error: 'Administrator access could not be verified' }, 503)
  if (!owner) return json({ error: 'Owner administrator access required' }, 403)

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body || typeof body.action !== 'string') return json({ error: 'Admin action required' }, 400)
  let result: Record<string, unknown> = {}

  if (body.action === 'review-report') {
    if (typeof body.reportId !== 'string' || !uuid.test(body.reportId) || !['reviewing', 'resolved', 'dismissed'].includes(String(body.status))) return json({ error: 'Valid report and review status required' }, 400)
    const { data, error } = await admin.from('nightstream_reports').update({ status: body.status }).eq('id', body.reportId).select('id,status').maybeSingle()
    if (error) return json({ error: 'Report could not be updated' }, 503)
    if (!data) return json({ error: 'Report was not found' }, 404)
    result = { reportId: data.id, status: data.status }
  } else if (body.action === 'review-creator') {
    if (typeof body.userId !== 'string' || !uuid.test(body.userId) || !['approved', 'suspended'].includes(String(body.status))) return json({ error: 'Valid creator and review status required' }, 400)
    const { data, error } = await admin.from('nightstream_creator_profiles').update({
      creator_status: body.status,
      approved_at: body.status === 'approved' ? new Date().toISOString() : null,
    }).eq('user_id', body.userId).select('user_id,creator_status').maybeSingle()
    if (error) return json({ error: 'Creator profile could not be updated' }, 503)
    if (!data) return json({ error: 'Creator application was not found' }, 404)
    result = { userId: data.user_id, status: data.creator_status }
  } else if (body.action === 'review-media') {
    if (typeof body.mediaId !== 'string' || !uuid.test(body.mediaId) || !['approved', 'rejected', 'removed'].includes(String(body.status))) return json({ error: 'Valid media item and moderation status required' }, 400)
    const { data, error } = await admin.from('nightstream_media').update({ moderation_state: body.status }).eq('id', body.mediaId).select('id,moderation_state').maybeSingle()
    if (error) return json({ error: 'Media item could not be updated' }, 503)
    if (!data) return json({ error: 'Media item was not found' }, 404)
    result = { mediaId: data.id, status: data.moderation_state }
  } else if (body.action === 'moderate-chat') {
    if (typeof body.messageId !== 'string' || !uuid.test(body.messageId) || !['hidden', 'removed', 'visible'].includes(String(body.status))) return json({ error: 'Valid chat message and moderation status required' }, 400)
    const { data, error } = await admin.from('nightstream_chat_messages').update({ moderation_state: body.status }).eq('id', body.messageId).select('id,moderation_state').maybeSingle()
    if (error) return json({ error: 'Chat message could not be updated' }, 503)
    if (!data) return json({ error: 'Chat message was not found' }, 404)
    result = { messageId: data.id, status: data.moderation_state }
  } else if (body.action === 'remove-participant') {
    if (typeof body.roomId !== 'string' || !uuid.test(body.roomId) || typeof body.userId !== 'string' || !uuid.test(body.userId)) return json({ error: 'Valid room and participant IDs required' }, 400)
    const { data: room, error: roomError } = await admin.from('nightstream_live_rooms').select('id,room_key,host_id,status').eq('id', body.roomId).maybeSingle()
    if (roomError) return json({ error: 'Room could not be loaded' }, 503)
    if (!room) return json({ error: 'Room was not found' }, 404)
    if (room.host_id === body.userId) return json({ error: 'The host must end the room; the host cannot be removed as a participant' }, 409)
    const { data: protectedAdmin, error: protectedAdminError } = await admin.from('tikora_admins').select('user_id')
      .eq('user_id', body.userId).eq('role', 'super_admin').maybeSingle()
    if (protectedAdminError) return json({ error: 'Participant administrator status could not be verified' }, 503)
    if (protectedAdmin) return json({ error: 'The owner administrator cannot be removed from a Nightstream room' }, 409)
    const { data: member, error: memberError } = await admin.from('nightstream_live_participants').select('role,state').eq('room_id', room.id).eq('user_id', body.userId).maybeSingle()
    if (memberError) return json({ error: 'Participant could not be loaded' }, 503)
    if (!member) return json({ error: 'Participant was not found' }, 404)
    if (['initializing', 'live'].includes(room.status)) {
      try {
        const roomService = createLiveKitRoomService(getLiveKitProviderConfig())
        const participants = await roomService.listParticipants(room.room_key)
        const target = participants.find(p => {
          try { const metadata = JSON.parse(p.metadata || '{}'); return metadata.product === 'nightstream' && metadata.userId === body.userId }
          catch { return false }
        })
        if (target) await roomService.removeParticipant(room.room_key, target.identity)
      } catch (error) {
        console.error('Nightstream participant removal failed', error)
        return json({ error: 'LiveKit participant removal failed; membership was not changed' }, 503)
      }
    }
    const { error } = await admin.from('nightstream_live_participants').update({ state: 'removed', can_publish: false, consent_confirmed_at: null, left_at: new Date().toISOString() }).eq('room_id', room.id).eq('user_id', body.userId)
    if (error) return json({ error: 'Participant membership could not be removed' }, 503)
    result = { roomId: room.id, userId: body.userId, status: 'removed' }
  } else {
    return json({ error: 'Unsupported Nightstream admin action' }, 400)
  }

  await admin.from('nightstream_audit_events').insert({
    actor_id: auth.user.id,
    event_type: 'admin.' + body.action,
    target_type: String(body.action),
    target_id: String(result.reportId ?? result.userId ?? result.mediaId ?? result.messageId ?? result.roomId ?? ''),
    metadata: result,
  })
  return json({ success: true, ...result })
})
