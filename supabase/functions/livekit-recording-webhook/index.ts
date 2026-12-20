import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { WebhookReceiver } from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const apiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const authorization = request.headers.get('Authorization') ?? ''
  if (isPlaceholderCredential(apiKey) || isPlaceholderCredential(apiSecret) || !supabaseUrl || !serviceRoleKey) {
    return json({ error: 'Recording webhook is not configured.' }, 503)
  }
  if (!authorization) return json({ error: 'Missing LiveKit webhook signature.' }, 401)

  let event: Awaited<ReturnType<WebhookReceiver['receive']>>
  try {
    const rawBody = await request.text()
    const receiver = new WebhookReceiver(apiKey, apiSecret)
    event = await receiver.receive(rawBody, authorization)
  } catch {
    return json({ error: 'Invalid LiveKit webhook signature or payload.' }, 401)
  }

  const egressInfo = event.egressInfo
  if (!egressInfo?.egressId) return json({ received: true, ignored: true })

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const isComplete = egressInfo.status === 3 || String(egressInfo.status) === 'EGRESS_COMPLETE'
  const isFailure = egressInfo.status === 4 || egressInfo.status === 5 ||
    egressInfo.status === 6 || ['EGRESS_FAILED', 'EGRESS_ABORTED', 'EGRESS_LIMIT_REACHED'].includes(String(egressInfo.status))
  if (!isComplete && !isFailure) return json({ received: true, pending: true })

  const { data: recording, error: recordingLookupError } = await admin.from('live_recordings')
    .select('room_id')
    .eq('egress_id', egressInfo.egressId)
    .maybeSingle()
  if (recordingLookupError || !recording?.room_id) {
    return json({ error: 'Recording record is not available yet; LiveKit may retry this webhook.' }, 500)
  }
  const fileResult = Array.isArray(egressInfo.fileResults) ? egressInfo.fileResults[0] : undefined
  const update: Record<string, unknown> = {
    status: isComplete ? 'ready' : 'failed',
    ended_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    error_message: isComplete ? null : String(egressInfo.error ?? 'LiveKit Egress did not complete.').slice(0, 1000),
  }
  if (isComplete && typeof fileResult?.size === 'number' && fileResult.size >= 0) {
    update.file_size_bytes = fileResult.size
  }
  const { error } = await admin.from('live_recordings')
    .update(update)
    .eq('egress_id', egressInfo.egressId)
    .eq('status', 'processing')
  if (error) return json({ error: 'Could not update recording status.' }, 500)
  const { error: roomError } = await admin.from('live_rooms')
    .update({ recording_active: false })
    .eq('id', recording.room_id)
  if (roomError) return json({ error: 'Could not clear the LIVE recording indicator.' }, 500)
  return json({ received: true, completed: isComplete })
})
