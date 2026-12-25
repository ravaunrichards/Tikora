import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { AccessToken } from 'npm:livekit-server-sdk@2.21.0'
import { createLiveKitRoomService, getLiveKitProviderConfig } from '../_shared/livekit.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
function randomMeetingCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('')
}
function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Unexpected MeetWave service error.' }
function isMissingLiveKitRoomError(error: unknown): boolean {
  const message = errorMessage(error).toLowerCase()
  return message.includes('requested room does not exist') || message.includes('room does not exist') || message.includes('room not found')
}
const meetingFields = 'id,host_subject,title,meeting_code,visibility,status,scheduled_at,started_at,ended_at,max_participants,created_at'
const allowedReactions = ['👍','👏','❤️','😂','😮','🎉','👎']

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authorization required' }, 401)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: 'MeetWave service is not configured.' }, 503)
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ error: 'Invalid session.' }, 401)
  let body: Record<string, unknown>
  try {
    const parsed = await request.json()
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json({ error: 'Invalid request body.' }, 400)
    body = parsed as Record<string, unknown>
  } catch { return json({ error: 'Invalid JSON body.' }, 400) }
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const userId = authData.user.id
  const requestedAction = typeof body.action === 'string' ? body.action : ''
  const aliases: Record<string,string> = { list_meetings:'list', create_meeting:'create', leave_meeting:'leave', end_meeting:'end' }
  let action = aliases[requestedAction] ?? requestedAction
  const meetingId = typeof body.meetingId === 'string' ? body.meetingId : ''
  const validId = (value: string) => /^[0-9a-f-]{36}$/i.test(value)
  const audit = async (id: string, event: string, details: Record<string,unknown> = {}) => {
    await admin.from('mw_meeting_audit').insert({ meeting_id:id, actor_subject:userId, event_type:event, details })
  }
  const access = async (id: string) => {
    const { data } = await admin.from('mw_meeting_access').select('role').eq('meeting_id',id).eq('user_subject',userId).maybeSingle()
    return data
  }
  const member = async (id: string) => {
    const { data } = await admin.from('mw_participants').select('role,status').eq('meeting_id',id).eq('user_subject',userId).maybeSingle()
    return data
  }
  const requireMember = async (id: string, allowLeft = false) => {
    if (!validId(id)) return { error: 'Valid meeting ID required.', status: 400, role: null as string | null }
    const a = await access(id), p = await member(id)
    if (!a || !p || (!allowLeft && p.status !== 'joined') || p.status === 'removed') return { error:'Meeting membership is required for this action.', status:403, role:null }
    return { error:null, status:200, role:a.role }
  }

  // Accept an invitation using the one-time token created by create_invitation.
  // The token is hashed before lookup and bound to the verified Tikora account.
  if (action === 'accept_invitation') {
    const inviteToken = typeof body.inviteToken === 'string' ? body.inviteToken.trim() : ''
    if (inviteToken.length < 20 || inviteToken.length > 256) return json({ error: 'A valid invitation token is required.' }, 400)
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inviteToken))
    const tokenHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
    const now = new Date().toISOString()
    const { data: invitation, error: invitationError } = await admin.from('mw_meeting_invitations')
      .select('id,meeting_id,invitee_subject,invitee_email,status,expires_at')
      .eq('token_hash', tokenHash).eq('status', 'pending').gt('expires_at', now).maybeSingle()
    if (invitationError) return json({ error: 'Could not verify the invitation.' }, 500)
    if (!invitation) return json({ error: 'Invitation is invalid, expired or already used.' }, 404)
    const accountEmail = String(authData.user.email ?? '').trim().toLowerCase()
    if (invitation.invitee_subject && invitation.invitee_subject !== userId) return json({ error: 'This invitation belongs to another Tikora account.' }, 403)
    if (invitation.invitee_email && invitation.invitee_email.trim().toLowerCase() !== accountEmail) return json({ error: 'Sign in with the email address that received this invitation.' }, 403)
    if (!invitation.invitee_subject && !invitation.invitee_email) return json({ error: 'This invitation is not bound to an account.' }, 403)
    const { data: existingParticipant, error: participantLookupError } = await admin.from('mw_participants')
      .select('role,status').eq('meeting_id', invitation.meeting_id).eq('user_subject', userId).maybeSingle()
    if (participantLookupError) return json({ error: 'Could not verify existing meeting membership.' }, 500)
    if (existingParticipant?.status === 'removed') return json({ error: 'You are not allowed to rejoin this meeting.' }, 403)
    const existingAccess = await access(invitation.meeting_id)
    const participantRole = existingParticipant?.role === 'host' || existingParticipant?.role === 'co_host'
      ? existingParticipant.role : 'participant'
    const participantStatus = existingParticipant?.status === 'joined' ? 'joined' : 'invited'
    const { error: participantError } = await admin.from('mw_participants')
      .upsert({ meeting_id: invitation.meeting_id, user_subject: userId, role: participantRole, status: participantStatus, joined_at: existingParticipant?.status === 'joined' ? undefined : null, updated_at: now }, { onConflict: 'meeting_id,user_subject' })
    if (participantError) return json({ error: 'Could not initialize participant membership.' }, 500)
    const { error: accessError } = await admin.from('mw_meeting_access')
      .upsert({ meeting_id: invitation.meeting_id, user_subject: userId, role: existingAccess?.role ?? participantRole }, { onConflict: 'meeting_id,user_subject' })
    if (accessError) return json({ error: 'Could not initialize meeting access.' }, 500)
    const { data: accepted, error: acceptError } = await admin.from('mw_meeting_invitations')
      .update({ status: 'accepted', invitee_subject: userId })
      .eq('id', invitation.id).eq('status', 'pending').select('id').maybeSingle()
    if (acceptError) return json({ error: 'Could not accept the invitation.' }, 500)
    if (!accepted) {
      const { data: currentInvitation } = await admin.from('mw_meeting_invitations')
        .select('status,invitee_subject').eq('id', invitation.id).maybeSingle()
      if (currentInvitation?.status !== 'accepted' || currentInvitation.invitee_subject !== userId) {
        return json({ error: 'This invitation was already used.' }, 409)
      }
    }
    await audit(invitation.meeting_id, 'invitation.accepted')
    return json({ accepted: true, meetingId: invitation.meeting_id })
  }


  if (action === 'list') {
    const { data: memberships, error: membershipError } = await admin.from('mw_participants').select('meeting_id').eq('user_subject',userId).neq('status','removed')
    if (membershipError) return json({ error:'Could not load your meeting memberships.' },500)
    const ids = (memberships ?? []).map(x=>x.meeting_id)
    const { data: owned, error } = await admin.from('mw_meetings').select(meetingFields)
      .eq('host_subject',userId).order('scheduled_at',{ascending:true,nullsFirst:false}).limit(100)
    if (error) return json({ error:'Could not load your meetings.' },500)
    let joined: Record<string,unknown>[] = []
    if (ids.length) {
      const r = await admin.from('mw_meetings').select(meetingFields).in('id',ids)
        .order('scheduled_at',{ascending:true,nullsFirst:false}).limit(100)
      if (r.error) return json({ error:'Could not load joined meetings.' },500)
      joined = r.data ?? []
    }
    const { data: hiddenRows, error: hiddenError } = await admin.from('mw_meeting_list_state')
      .select('meeting_id').eq('user_subject',userId)
    if (hiddenError) return json({ error:'Could not load your meeting-list preferences. Please try again.' },500)
    const hiddenIds = new Set((hiddenRows ?? []).map(row => String(row.meeting_id)))
    const map = new Map<string,Record<string,unknown>>()
    for (const m of [...(owned ?? []),...joined]) map.set(String(m.id),m as Record<string,unknown>)
    const showHidden = body.showHidden === true
    const meetings = [...map.values()]
      .filter(meeting => hiddenIds.has(String(meeting.id)) === showHidden)
      .map(meeting => ({ ...meeting, is_hidden: hiddenIds.has(String(meeting.id)) }))
      .slice(0,100)
    return json({ meetings, hiddenCount: hiddenIds.size })
  }

  if (action === 'hide_meetings' || action === 'restore_meetings') {
    const supplied = Array.isArray(body.meetingIds) ? body.meetingIds : []
    const meetingIds = [...new Set(supplied.filter((id): id is string => typeof id === 'string'))]
    if (!meetingIds.length || meetingIds.length > 100 || meetingIds.length !== supplied.length ||
        meetingIds.some(id => !validId(id))) {
      return json({ error:'Select between 1 and 100 valid meetings.' },400)
    }
    if (action === 'hide_meetings') {
      const { data: accessible, error: accessError } = await admin.from('mw_meeting_access')
        .select('meeting_id').eq('user_subject',userId).in('meeting_id',meetingIds)
      if (accessError) return json({ error:'Could not verify your meeting access.' },500)
      const accessibleIds = new Set((accessible ?? []).map(row => String(row.meeting_id)))
      if (meetingIds.some(id => !accessibleIds.has(id))) return json({ error:'You can only clear meetings from your own meeting list.' },403)
      const { error } = await admin.from('mw_meeting_list_state').upsert(
        meetingIds.map(meeting_id => ({ user_subject:userId, meeting_id, hidden_at:new Date().toISOString() })),
        { onConflict:'user_subject,meeting_id' },
      )
      if (error) return json({ error:'Could not clear the selected meetings from your list.' },500)
      return json({ success:true, hiddenCount:meetingIds.length })
    }
    const { data, error } = await admin.from('mw_meeting_list_state').delete()
      .eq('user_subject',userId).in('meeting_id',meetingIds).select('meeting_id')
    if (error) return json({ error:'Could not restore the selected meetings.' },500)
    return json({ success:true, restoredCount:data?.length ?? 0 })
  }

  if (action === 'hide_all_meetings' || action === 'restore_all_meetings') {
    if (action === 'hide_all_meetings') {
      let hiddenCount = 0
      for (let offset = 0; ; offset += 1000) {
        const { data: accessible, error: accessError } = await admin.from('mw_meeting_access')
          .select('meeting_id').eq('user_subject',userId).order('meeting_id').range(offset,offset + 999)
        if (accessError) return json({ error:'Could not load your meeting memberships.' },500)
        if (!accessible?.length) break
        const { error } = await admin.from('mw_meeting_list_state').upsert(
          accessible.map(row => ({ user_subject:userId, meeting_id:String(row.meeting_id), hidden_at:new Date().toISOString() })),
          { onConflict:'user_subject,meeting_id' },
        )
        if (error) return json({ error:'Could not clear your meeting list.' },500)
        hiddenCount += accessible.length
        if (accessible.length < 1000) break
      }
      return json({ success:true, hiddenCount })
    }
    const { data, error } = await admin.from('mw_meeting_list_state').delete()
      .eq('user_subject',userId).select('meeting_id')
    if (error) return json({ error:'Could not restore your hidden meetings.' },500)
    return json({ success:true, restoredCount:data?.length ?? 0 })
  }

  if (action === 'create') {
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const scheduledAt = typeof body.scheduledAt === 'string' && body.scheduledAt ? body.scheduledAt : null
    const visibility = ['private','unlisted','public'].includes(String(body.visibility)) ? String(body.visibility) : 'unlisted'
    const max = Number.isInteger(body.maxParticipants) ? Number(body.maxParticipants) : 100
    if (!title || title.length>160) return json({ error:'Meeting title must contain 1–160 characters.' },400)
    if (max<2 || max>1000) return json({ error:'Meeting capacity must be between 2 and 1000.' },400)
    if (scheduledAt && (!Number.isFinite(Date.parse(scheduledAt)) || Date.parse(scheduledAt)<Date.now()-60000)) return json({ error:'Choose a valid future date and time.' },400)
    const code = randomMeetingCode()
    const idempotencyKey = request.headers.get('idempotency-key') || crypto.randomUUID()
    const { data, error } = await admin.rpc('mw_create_meeting',{
      p_host_subject:userId,p_title:title,p_meeting_code:code,p_visibility:visibility,p_status:'scheduled',
      p_scheduled_at:scheduledAt,p_max_participants:max,p_idempotency_key:idempotencyKey,
    })
    if (error || !data) return json({ error:'Could not create the meeting.' },500)
    const meeting = data as Record<string,unknown>
    await audit(String(meeting.id),'meeting.created',{visibility,scheduled:Boolean(scheduledAt)})
    return json({ meeting })
  }

  if (action === 'get_meeting' || action === 'get_meeting_by_code') {
    const code = typeof body.meetingCode==='string' ? body.meetingCode.trim().toUpperCase() : ''
    if (action==='get_meeting' && !validId(meetingId)) return json({error:'Valid meeting ID required.'},400)
    if (action==='get_meeting_by_code' && !/^[A-Z0-9]{10,16}$/.test(code)) return json({error:'Enter a valid MeetWave meeting code.'},400)
    let q=admin.from('mw_meetings').select(meetingFields)
    q=action==='get_meeting' ? q.eq('id',meetingId) : q.eq('meeting_code',code)
    const {data:meeting,error}=await q.maybeSingle()
    if(error || !meeting) return json({error:'Meeting not found.'},404)
    const a=await access(meeting.id)
    if(meeting.visibility==='private' && !a) {
      const {data:invite}=await admin.from('mw_meeting_invitations').select('id').eq('meeting_id',meeting.id).eq('invitee_subject',userId).eq('status','pending').gt('expires_at',new Date().toISOString()).maybeSingle()
      if(!invite) return json({error:'A valid invitation is required.'},403)
    }
    return json({meeting,role:a?.role ?? (meeting.host_subject===userId?'host':'participant')})
  }

  if (action === 'join_meeting' || action === 'join') {
    let id=meetingId
    if (!validId(id)) {
      const code=typeof body.meetingCode==='string'?body.meetingCode.trim().toUpperCase():''
      if(!/^[A-Z0-9]{10,16}$/.test(code)) return json({error:'Enter a valid MeetWave meeting code.'},400)
      const {data}=await admin.from('mw_meetings').select('id').eq('meeting_code',code).maybeSingle()
      if(!data) return json({error:'Meeting not found.'},404)
      id=data.id
    }
    const {data:meeting}=await admin.from('mw_meetings').select(meetingFields).eq('id',id).maybeSingle()
    if(!meeting) return json({error:'Meeting not found.'},404)
    const currentAccess=await access(id)
    const {data:settings}=await admin.from('mw_meeting_settings').select('waiting_room_enabled').eq('meeting_id',id).maybeSingle()
    if(settings?.waiting_room_enabled && meeting.host_subject!==userId && !currentAccess) {
      const {data:waiting}=await admin.from('mw_waiting_room').select('status').eq('meeting_id',id).eq('user_subject',userId).maybeSingle()
      if(waiting?.status!=='admitted') {
        await admin.from('mw_waiting_room').upsert({meeting_id:id,user_subject:userId,status:'waiting',requested_at:new Date().toISOString()},{onConflict:'meeting_id,user_subject'})
        await admin.from('mw_participants').upsert({meeting_id:id,user_subject:userId,role:'participant',status:'waiting',updated_at:new Date().toISOString()},{onConflict:'meeting_id,user_subject'})
        return json({waiting:true,meetingId:id})
      }
    }
    const {data:joined,error}=await admin.rpc('mw_join_meeting',{p_meeting_id:id,p_user_subject:userId})
    if(error || !joined) return json({error:/INVITATION_REQUIRED|REMOVED|FULL/.test(error?.message??'')?'You are not allowed to join this meeting.':'Meeting could not be joined.'},403)
    const roomName='meetwave-'+id.replaceAll('-','')
    try {
      const config=getLiveKitProviderConfig()
      const livekit=createLiveKitRoomService(config)
      const rooms=await livekit.listRooms()
      if(!rooms.some(r=>r.name===roomName)) await livekit.createRoom({name:roomName,maxParticipants:meeting.max_participants})
      const token=new AccessToken(config.apiKey,config.apiSecret,{identity:userId,name:String(authData.user.user_metadata?.display_name||authData.user.user_metadata?.username||'Tikora member').slice(0,128),ttl:'30m'})
      token.addGrant({roomJoin:true,room:roomName,canPublish:true,canSubscribe:true,canPublishData:true})
      await admin.from('mw_meetings').update({status:'active',started_at:meeting.started_at||new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id)
      await audit(id,'meeting.joined',{role:joined.role})
      return json({waiting:false,joined:true,meetingId:id,mediaConfigured:true,livekitUrl:config.url,token:await token.toJwt(),meeting:{...meeting,role:joined.role}})
    } catch(error) {
      console.error('[meetwave-api] LiveKit provider connection failed:',errorMessage(error))
      await audit(id,'meeting.media_unavailable',{reason:'provider_unavailable'})
      return json({waiting:false,joined:true,meetingId:id,mediaConfigured:false,meeting:{...meeting,role:joined.role},notice:'Meeting collaboration is available, but audio/video is temporarily unavailable.'})
    }
  }

  if (action === 'leave' || action === 'end') {
    if(!validId(meetingId)) return json({error:'Valid meeting ID required.'},400)
    const {data:meeting}=await admin.from('mw_meetings').select('id,host_subject,status').eq('id',meetingId).maybeSingle()
    if(!meeting) return json({error:'Meeting not found.'},404)
    if(action==='end') {
      if(meeting.host_subject!==userId) return json({error:'Only the host can end this meeting.'},403)
      const now=new Date().toISOString()
      const {error}=await admin.from('mw_meetings').update({status:'ended',ended_at:now,updated_at:now}).eq('id',meetingId)
      if(error) return json({error:'Could not end meeting.'},500)
      await admin.from('mw_participants').update({status:'left',updated_at:now}).eq('meeting_id',meetingId).eq('status','joined')
      await audit(meetingId,'meeting.ended')
      try { const c=getLiveKitProviderConfig(); await createLiveKitRoomService(c).deleteRoom('meetwave-'+meetingId.replaceAll('-','')) } catch(e){if(!isMissingLiveKitRoomError(e)) console.error('[meetwave-api] room cleanup failed',errorMessage(e))}
      return json({ended:true})
    }
    await admin.from('mw_participants').update({status:'left',updated_at:new Date().toISOString()}).eq('meeting_id',meetingId).eq('user_subject',userId)
    await admin.from('mw_waiting_room').update({status:'cancelled'}).eq('meeting_id',meetingId).eq('user_subject',userId)
    await audit(meetingId,'meeting.left')
    return json({left:true})
  }

  if (action === 'get_waiting_status') {
    if (!validId(meetingId)) return json({ error: 'Valid meeting ID required.' }, 400)
    const { data, error } = await admin.from('mw_waiting_room').select('status')
      .eq('meeting_id', meetingId).eq('user_subject', userId).maybeSingle()
    if (error) return json({ error: 'Could not check waiting-room status.' }, 500)
    if (!data) return json({ error: 'No waiting-room request exists.' }, 404)
    return json({ waitingStatus: data.status })
  }

  if (action === 'list_participants') {
    const check=await requireMember(meetingId,true); if(check.error) return json({error:check.error},check.status)
    const {data,error}=await admin.from('mw_participants').select('user_subject,role,status,joined_at').eq('meeting_id',meetingId).in('status',['joined','waiting']).order('joined_at',{ascending:true})
    if(error) return json({error:'Could not load participants.'},500)
    return json({participants:data??[]})
  }

  if (action === 'list_hands') {
    const check = await requireMember(meetingId, true); if (check.error) return json({ error: check.error }, check.status)
    const { data, error } = await admin.from('mw_hand_raises').select('user_subject,is_raised,raised_at')
      .eq('meeting_id', meetingId).eq('is_raised', true).order('raised_at', { ascending: true })
    if (error) return json({ error: 'Could not load raised hands.' }, 500)
    return json({ hands: data ?? [] })
  }

  if (action === 'list_waiting_room') {
    const check=await requireMember(meetingId,true); if(check.error) return json({error:check.error},check.status)
    if(!['host','co_host'].includes(check.role??'')) return json({error:'Only hosts can view the waiting room.'},403)
    const {data,error}=await admin.from('mw_waiting_room').select('user_subject,status,requested_at').eq('meeting_id',meetingId).eq('status','waiting').order('requested_at')
    if(error) return json({error:'Could not load waiting room.'},500)
    return json({waiting:data??[]})
  }

  if (action === 'admit_participant' || action === 'deny_participant') {
    const check=await requireMember(meetingId); if(check.error) return json({error:check.error},check.status)
    if(!['host','co_host'].includes(check.role??'')) return json({error:'Only hosts can moderate the waiting room.'},403)
    const subject=typeof body.userSubject==='string'?body.userSubject:''
    if(!subject) return json({error:'Participant is required.'},400)
    const status=action==='admit_participant'?'admitted':'denied'
    const {error}=await admin.from('mw_waiting_room').update({status,reviewed_by:userId,reviewed_at:new Date().toISOString()}).eq('meeting_id',meetingId).eq('user_subject',subject).eq('status','waiting')
    if(error) return json({error:'Could not update waiting-room status.'},500)
    if(status==='admitted') await admin.from('mw_meeting_access').upsert({meeting_id:meetingId,user_subject:subject,role:'participant'},{onConflict:'meeting_id,user_subject'})
    await audit(meetingId,'waiting_room.'+status,{user_subject:subject})
    return json({success:true})
  }

  if (action === 'send_message' || action === 'list_messages') {
    const check=await requireMember(meetingId,true); if(check.error) return json({error:check.error},check.status)
    if(action==='list_messages') {
      const {data,error}=await admin.from('mw_meeting_messages').select('id,sender_subject,message,message_type,created_at').eq('meeting_id',meetingId).is('deleted_at',null).order('created_at').limit(200)
      if(error) return json({error:'Could not load meeting chat.'},500)
      return json({messages:data??[]})
    }
    const message=typeof body.message==='string'?body.message.trim():''
    if(!message||message.length>4000) return json({error:'Messages must contain 1–4,000 characters.'},400)
    const {data,error}=await admin.from('mw_meeting_messages').insert({meeting_id:meetingId,sender_subject:userId,message,message_type:'text'}).select('id,sender_subject,message,message_type,created_at').single()
    if(error) return json({error:'Could not send message.'},500)
    return json({message:data})
  }

  if (action === 'list_polls' || action === 'create_poll' || action === 'vote_poll') {
    const check=await requireMember(meetingId,true); if(check.error) return json({error:check.error},check.status)
    if(action==='list_polls') {
      const {data,error}=await admin.from('mw_polls').select('id,question,options,status,created_at').eq('meeting_id',meetingId).order('created_at',{ascending:false})
      if(error) return json({error:'Could not load polls.'},500)
      return json({polls:data??[]})
    }
    if(action==='create_poll') {
      if(!['host','co_host'].includes(check.role??'')) return json({error:'Only hosts can create polls.'},403)
      const question=typeof body.question==='string'?body.question.trim():''
      const options=Array.isArray(body.options)?body.options.filter(x=>typeof x==='string').map(x=>x.trim()).filter(Boolean):[]
      if(!question||question.length>1000||options.length<2||options.length>20) return json({error:'A poll needs a question and 2–20 options.'},400)
      const {data,error}=await admin.from('mw_polls').insert({meeting_id:meetingId,created_by:userId,question,options,status:body.publish?'open':'draft'}).select('id,question,options,status,created_at').single()
      if(error) return json({error:'Could not create poll.'},500)
      return json({poll:data})
    }
    const pollId=typeof body.pollId==='string'?body.pollId:''
    const option=Number(body.option)
    const {data:poll}=await admin.from('mw_polls').select('options,status').eq('id',pollId).eq('meeting_id',meetingId).maybeSingle()
    if(!poll||poll.status!=='open'||!Number.isInteger(option)||option<0||option>=poll.options.length) return json({error:'Poll or selected option is unavailable.'},400)
    const {error}=await admin.from('mw_poll_votes').upsert({poll_id:pollId,voter_subject:userId,selected_options:[option]},{onConflict:'poll_id,voter_subject'})
    if(error) return json({error:'Could not record poll vote.'},500)
    return json({success:true})
  }

  if (action === 'ask_question' || action === 'list_questions' || action === 'vote_question') {
    const check=await requireMember(meetingId,true); if(check.error) return json({error:check.error},check.status)
    if(action==='list_questions') {
      const {data,error}=await admin.from('mw_meeting_questions').select('id,question,anonymous,status,upvotes,created_at').eq('meeting_id',meetingId).order('upvotes',{ascending:false}).order('created_at')
      if(error) return json({error:'Could not load questions.'},500)
      return json({questions:data??[]})
    }
    if(action==='ask_question') {
      const question=typeof body.question==='string'?body.question.trim():''
      if(!question||question.length>2000) return json({error:'Questions must contain 1–2,000 characters.'},400)
      const {data,error}=await admin.from('mw_meeting_questions').insert({meeting_id:meetingId,asker_subject:userId,question,anonymous:false,status:'open'}).select('id,question,anonymous,status,upvotes,created_at').single()
      if(error) return json({error:'Could not submit question.'},500)
      return json({question:data})
    }
    const questionId=typeof body.questionId==='string'?body.questionId:''
    const {data,error}=await admin.rpc('mw_vote_question',{p_question_id:questionId,p_meeting_id:meetingId,p_user_subject:userId})
    if(error) return json({error:'Could not record question vote.'},500)
    return json({success:Boolean(data)})
  }

  if (action === 'send_reaction') {
    const check=await requireMember(meetingId); if(check.error) return json({error:check.error},check.status)
    const reaction=typeof body.reaction==='string'?body.reaction:''
    if(!allowedReactions.includes(reaction)) return json({error:'Unsupported reaction.'},400)
    const {error}=await admin.from('mw_meeting_reactions').insert({meeting_id:meetingId,user_subject:userId,reaction})
    if(error) return json({error:'Could not send reaction.'},500)
    return json({success:true})
  }

  if (action === 'list_reactions') {
    const check = await requireMember(meetingId, true); if (check.error) return json({ error: check.error }, check.status)
    const { data, error } = await admin.from('mw_meeting_reactions').select('user_subject,reaction,created_at')
      .eq('meeting_id', meetingId).order('created_at', { ascending: false }).limit(100)
    if (error) return json({ error: 'Could not load meeting reactions.' }, 500)
    return json({ reactions: data ?? [] })
  }

  if (action === 'raise_hand') {
    const check=await requireMember(meetingId); if(check.error) return json({error:check.error},check.status)
    const raised=body.raised===true
    const {error}=await admin.from('mw_hand_raises').upsert({meeting_id:meetingId,user_subject:userId,is_raised:raised,updated_at:new Date().toISOString()},{onConflict:'meeting_id,user_subject'})
    if(error) return json({error:'Could not update raised hand.'},500)
    return json({raised})
  }

  if (action === 'create_invitation') {
    const check=await requireMember(meetingId); if(check.error) return json({error:check.error},check.status)
    if(!['host','co_host'].includes(check.role??'')) return json({error:'Only hosts can create invitations.'},403)
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():''
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({error:'Enter a valid email address.'},400)
    const inviteToken=crypto.randomUUID()+crypto.randomUUID()
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(inviteToken))
    const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
    const {error}=await admin.from('mw_meeting_invitations').insert({meeting_id:meetingId,invitee_email:email,token_hash:tokenHash,invited_by:userId,status:'pending',expires_at:new Date(Date.now()+7*86400000).toISOString()})
    if(error) return json({error:'Could not create invitation.'},500)
    return json({inviteToken})
  }

  if (action === 'promote_cohost') {
    const check = await requireMember(meetingId); if (check.error) return json({ error: check.error }, check.status)
    if (!['host', 'co_host'].includes(check.role ?? '')) return json({ error: 'Only hosts can promote a co-host.' }, 403)
    const subject = typeof body.userSubject === 'string' ? body.userSubject : ''
    if (!validId(subject) || subject === userId) return json({ error: 'Valid participant required.' }, 400)
    const { data: target, error: targetError } = await admin.from('mw_participants').select('role,status')
      .eq('meeting_id', meetingId).eq('user_subject', subject).maybeSingle()
    if (targetError) return json({ error: 'Could not verify the participant.' }, 500)
    if (!target || target.status !== 'joined' || target.role === 'host') return json({ error: 'Only a joined participant can be promoted.' }, 400)
    const { error: accessError } = await admin.from('mw_meeting_access')
      .upsert({ meeting_id: meetingId, user_subject: subject, role: 'co_host' }, { onConflict: 'meeting_id,user_subject' })
    if (accessError) return json({ error: 'Could not update co-host access.' }, 500)
    const { data: updated, error: participantError } = await admin.from('mw_participants')
      .update({ role: 'co_host', updated_at: new Date().toISOString() })
      .eq('meeting_id', meetingId).eq('user_subject', subject).eq('status', 'joined')
      .select('user_subject').maybeSingle()
    if (participantError || !updated) {
      await admin.from('mw_meeting_access').upsert({ meeting_id: meetingId, user_subject: subject, role: target.role }, { onConflict: 'meeting_id,user_subject' })
      return json({ error: 'Could not promote this participant to co-host.' }, 500)
    }
    await audit(meetingId, 'participant.promoted_to_co_host', { user_subject: subject })
    return json({ success: true, role: 'co_host' })
  }

  if (action === 'remove_participant') {
    const check=await requireMember(meetingId); if(check.error) return json({error:check.error},check.status)
    if(!['host','co_host'].includes(check.role??'')) return json({error:'Only hosts can remove participants.'},403)
    const subject=typeof body.userSubject==='string'?body.userSubject:(typeof body.participantId==='string'?body.participantId:'')
    if(!subject||subject===userId) return json({error:'Valid participant required.'},400)
    const {error}=await admin.from('mw_participants').update({status:'removed',updated_at:new Date().toISOString()}).eq('meeting_id',meetingId).eq('user_subject',subject)
    if(error) return json({error:'Could not remove participant.'},500)
    await admin.from('mw_meeting_access').delete().eq('meeting_id',meetingId).eq('user_subject',subject)
    try { const c=getLiveKitProviderConfig(); await createLiveKitRoomService(c).removeParticipant('meetwave-'+meetingId.replaceAll('-',''),subject) } catch(e){if(!isMissingLiveKitRoomError(e)) console.error('[meetwave-api] participant removal media cleanup failed',errorMessage(e))}
    return json({success:true})
  }

  if (action === 'get_settings' || action === 'save_settings') {
    if(!validId(meetingId)) return json({error:'Valid meeting ID required.'},400)
    const check=await requireMember(meetingId,true); if(check.error) return json({error:check.error},check.status)
    if(action==='get_settings') {
      const {data,error}=await admin.from('mw_meeting_settings').select('*').eq('meeting_id',meetingId).maybeSingle()
      if(error) return json({error:'Could not load meeting settings.'},500)
      return json({settings:data??{}})
    }
    if(!['host','co_host'].includes(check.role??'')) return json({error:'Only hosts can change meeting settings.'},403)
    const p=body.preferences as Record<string,unknown>
    if(!p||typeof p!=='object'||Array.isArray(p)) return json({error:'Settings must be an object.'},400)
    const allowed:Record<string,string>={waitingRoomEnabled:'waiting_room_enabled',meetingLocked:'meeting_locked',muteOnEntry:'mute_on_entry',participantScreenShare:'participant_screen_share',participantChat:'participant_chat',participantRename:'participant_rename',recordingPolicy:'recording_policy',captionsEnabled:'captions_enabled'}
    const patch:Record<string,unknown>={}
    for(const [k,v] of Object.entries(p)){const col=allowed[k];if(!col)return json({error:'Unsupported setting: '+k},400);patch[col]=v}
    const {data,error}=await admin.from('mw_meeting_settings').upsert({meeting_id:meetingId,...patch,updated_at:new Date().toISOString()},{onConflict:'meeting_id'}).select('*').single()
    if(error) return json({error:'Could not save meeting settings.'},500)
    return json({settings:data})
  }

  return json({error:'Unsupported MeetWave action: '+(requestedAction||'(missing action)')},400)
})
