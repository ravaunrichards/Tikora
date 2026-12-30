import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { createLiveKitRoomService, getLiveKitProviderConfig } from '../_shared/livekit.ts'

const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}})
const createRoomService=()=>createLiveKitRoomService(getLiveKitProviderConfig())

Deno.serve(async(request:Request)=>{
 if(request.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
 if(request.method!=='POST')return json({error:'Method not allowed'},405)
 const authorization=request.headers.get('Authorization'),url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 if(!authorization||!url||!anon||!service)return json({error:'Nightstream room service is not configured'},503)
 const caller=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}})
 const {data:auth,error:authError}=await caller.auth.getUser()
 if(authError||!auth.user)return json({error:'Valid sign-in required'},401)
 const body=await request.json().catch(()=>null) as {action?:string;roomId?:string;title?:string;description?:string;audience?:string;consentAccepted?:boolean;participantId?:string;role?:string;canPublish?:boolean}|null
 if(!body?.action)return json({error:'Action required'},400)
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:owner,error:ownerError}=await admin.from('tikora_admins').select('user_id').eq('user_id',auth.user.id).eq('role','super_admin').maybeSingle()
 if(ownerError)return json({error:'Administrator access could not be verified'},503)
 const isAdmin=Boolean(owner)
 let eligible=false
 if(!isAdmin){
  const {data:age,error:ageError}=await admin.from('nightstream_age_assurance').select('status,jurisdiction_allowed,verified_at,expires_at').eq('user_id',auth.user.id).maybeSingle()
  if(ageError)return json({error:'Platform eligibility could not be verified'},503)
  eligible=age?.status==='verified'&&age.jurisdiction_allowed===true&&Boolean(age.verified_at)&&Date.parse(age.verified_at!)<=Date.now()&&Boolean(age.expires_at)&&Date.parse(age.expires_at!)>Date.now()
 }
 if(!isAdmin&&!eligible)return json({error:'Current trusted 18+ verification is required'},403)
 const roomId=body.roomId
 if(body.action==='create'){
  if(typeof body.title!=='string'||body.title.trim().length<1||body.title.trim().length>120)return json({error:'A room title between 1 and 120 characters is required'},400)
  if(body.consentAccepted!==true)return json({error:'Host consent must be explicitly confirmed'},403)
  const audience=['public','followers','invite'].includes(body.audience??'')?body.audience!:'public'
  const {data:room,error}=await admin.from('nightstream_live_rooms').insert({host_id:auth.user.id,title:body.title.trim(),description:(body.description??'').slice(0,500),audience,status:'scheduled'}).select('id,room_key,status,title').single()
  if(error||!room)return json({error:'Unable to create Nightstream room'},503)
  const {error:memberError}=await admin.from('nightstream_live_participants').insert({room_id:room.id,user_id:auth.user.id,role:'host',state:'approved',can_publish:true,consent_confirmed_at:new Date().toISOString()})
  if(memberError){await admin.from('nightstream_live_rooms').delete().eq('id',room.id);return json({error:'Unable to initialize host membership'},503)}
  await admin.from('nightstream_audit_events').insert({actor_id:auth.user.id,event_type:'live.room_created',target_type:'room',target_id:room.id})
  return json({room})
 }
 if(!roomId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(roomId))return json({error:'Valid Nightstream room ID required'},400)
 const {data:room,error:roomError}=await admin.from('nightstream_live_rooms').select('id,room_key,host_id,status,audience').eq('id',roomId).maybeSingle()
 if(roomError||!room)return json({error:'Nightstream room not found'},404)
 const isHost=room.host_id===auth.user.id
 const {data:membership}=await admin.from('nightstream_live_participants').select('role,state').eq('room_id',room.id).eq('user_id',auth.user.id).maybeSingle()
 if(body.action==='start'){
  if(!isHost&&!isAdmin)return json({error:'Only the host or owner administrator can start this room'},403)
  if(room.status!=='scheduled')return json({error:'Room is not in the scheduled state'},409)
  let roomService
  try{roomService=createRoomService()}catch(e){return json({error:e instanceof Error?e.message:'LiveKit is not configured'},503)}
  try{await roomService.createRoom({name:room.room_key,emptyTimeout:60,maxParticipants:100})}catch(e){console.error('Nightstream LiveKit room creation failed',e);return json({error:'LiveKit room could not be initialized'},503)}
  const {error}=await admin.from('nightstream_live_rooms').update({status:'initializing'}).eq('id',room.id).eq('status','scheduled')
  if(error){try{await roomService.deleteRoom(room.room_key)}catch(e){console.error('Nightstream orphan room cleanup failed',e)}return json({error:'Room lifecycle update failed'},503)}
  return json({roomId:room.id,status:'initializing'})
 }
 if(body.action==='mark-live'){
  if(!isHost&&!isAdmin)return json({error:'Only the host or owner administrator can publish this room'},403)
  if(room.status!=='initializing')return json({error:'Room is not initializing'},409)
  let roomService
  try{roomService=createRoomService()}catch(e){return json({error:e instanceof Error?e.message:'LiveKit is not configured'},503)}
  let participants
  try{participants=await roomService.listParticipants(room.room_key)}catch(e){console.error('Nightstream host presence lookup failed',e);return json({error:'Host connection could not be verified'},503)}
  const hostConnected=participants.some(p=>{try{const m=JSON.parse(p.metadata||'{}');return m.product==='nightstream'&&m.userId===room.host_id&&m.role==='host'}catch{return false}})
  if(!hostConnected)return json({error:'The authorized host must connect to LiveKit before the room becomes discoverable'},409)
  const {error}=await admin.from('nightstream_live_rooms').update({status:'live',started_at:new Date().toISOString()}).eq('id',room.id).eq('status','initializing')
  if(error)return json({error:'Room could not be published'},503)
  await admin.from('nightstream_live_participants').update({state:'connected',joined_at:new Date().toISOString()}).eq('room_id',room.id).eq('user_id',room.host_id)
  await admin.from('nightstream_audit_events').insert({actor_id:auth.user.id,event_type:'live.room_started',target_type:'room',target_id:room.id})
  return json({roomId:room.id,status:'live'})
 }
 if(body.action==='end'){
  if(!isHost&&!isAdmin)return json({error:'Only the host or owner administrator can end this room'},403)
  if(['initializing','live'].includes(room.status)){
   let roomService
   try{roomService=createRoomService()}catch(e){return json({error:e instanceof Error?e.message:'LiveKit is not configured; active room remains unchanged'},503)}
   try{await roomService.deleteRoom(room.room_key)}catch(e){console.error('Nightstream LiveKit room termination failed',e);return json({error:'LiveKit room termination failed; database state was not changed'},503)}
  }
  const {error}=await admin.from('nightstream_live_rooms').update({status:'ended',ended_at:new Date().toISOString()}).eq('id',room.id).in('status',['scheduled','initializing','live'])
  if(error)return json({error:'Room could not be closed'},503)
  await admin.from('nightstream_audit_events').insert({actor_id:auth.user.id,event_type:'live.room_ended',target_type:'room',target_id:room.id})
  return json({roomId:room.id,status:'ended'})
 }
 if(body.action==='join-public'){
  if(room.status!=='live'||(room.audience!=='public'&&!isAdmin&&!isHost))return json({error:'This room is not open for your account'},403)
  const {error}=await admin.from('nightstream_live_participants').upsert({room_id:room.id,user_id:auth.user.id,role:'viewer',state:'approved',can_publish:false},{onConflict:'room_id,user_id'})
  if(error)return json({error:'Room membership could not be created'},503)
  return json({roomId:room.id,status:'approved',role:'viewer'})
 }
 if(body.action==='mark-connected'){
  if(room.status!=='live')return json({error:'Nightstream room is not live'},409)
  if(!membership||!['approved','connected'].includes(membership.state))return json({error:'Approved room membership is required'},403)
  let roomService
  try{roomService=createRoomService()}catch(e){return json({error:e instanceof Error?e.message:'LiveKit is not configured'},503)}
  let connectedParticipants
  try{connectedParticipants=await roomService.listParticipants(room.room_key)}catch(e){console.error('Nightstream participant presence lookup failed',e);return json({error:'LiveKit presence could not be verified'},503)}
  const present=connectedParticipants.some(p=>{try{const m=JSON.parse(p.metadata||'{}');return m.product==='nightstream'&&m.userId===auth.user.id}catch{return false}})
  if(!present)return json({error:'Your Nightstream LiveKit connection is not active'},409)
  if(!isAdmin&&!isHost){
   const hostConnected=connectedParticipants.some(p=>{try{const m=JSON.parse(p.metadata||'{}');return m.product==='nightstream'&&m.userId===room.host_id&&m.role==='host'}catch{return false}})
   if(!hostConnected)return json({error:'The host is no longer connected to this broadcast'},409)
  }
  const {error}=await admin.from('nightstream_live_participants').update({state:'connected',joined_at:new Date().toISOString()}).eq('room_id',room.id).eq('user_id',auth.user.id)
  if(error)return json({error:'Connected membership could not be recorded'},503)
  return json({roomId:room.id,status:'connected'})
 }
 if(body.action==='request-join'){
  if(isHost)return json({error:'The host is already a room participant'},409)
  if(room.status!=='live'||room.audience!=='public')return json({error:'Room is not open for public join requests'},403)
  const {error}=await admin.from('nightstream_live_participants').upsert({room_id:room.id,user_id:auth.user.id,role:'viewer',state:'requested',can_publish:false,consent_confirmed_at:null},{onConflict:'room_id,user_id'})
  if(error)return json({error:'Join request could not be saved'},503)
  return json({roomId:room.id,status:'requested'})
 }
 if(body.action==='approve-guest'){
  if(room.status!=='live')return json({error:'Nightstream room is not live'},409)
  if(!isHost&&!isAdmin)return json({error:'Only the host or owner administrator can approve guests'},403)
  if(typeof body.participantId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.participantId)||!['guest','viewer'].includes(body.role??''))return json({error:'Valid participant ID and approved role are required'},400)
  const {data:guestAdmin,error:guestAdminError}=await admin.from('tikora_admins').select('user_id').eq('user_id',body.participantId).eq('role','super_admin').maybeSingle()
  if(guestAdminError)return json({error:'Guest administrator status could not be verified'},503)
  let guestEligible=Boolean(guestAdmin)
  if(!guestEligible){
   const {data:guestAge,error:guestAgeError}=await admin.from('nightstream_age_assurance').select('status,jurisdiction_allowed,verified_at,expires_at').eq('user_id',body.participantId).maybeSingle()
   if(guestAgeError)return json({error:'Guest eligibility could not be verified'},503)
   guestEligible=guestAge?.status==='verified'&&guestAge.jurisdiction_allowed===true&&Boolean(guestAge.verified_at)&&Date.parse(guestAge.verified_at!)<=Date.now()&&Boolean(guestAge.expires_at)&&Date.parse(guestAge.expires_at!)>Date.now()
  }
  if(!guestEligible)return json({error:'Guest must have current verified 18+ eligibility'},403)
  const {data:approved,error}=await admin.from('nightstream_live_participants').update({role:body.role,state:'approved',can_publish:body.role==='guest'&&body.canPublish===true,consent_confirmed_at:null}).eq('room_id',room.id).eq('user_id',body.participantId).eq('state','requested').select('user_id').maybeSingle()
  if(error)return json({error:'Participant approval failed'},503)
  if(!approved)return json({error:'Pending participant request was not found'},404)
  return json({roomId:room.id,participantId:body.participantId,status:'approved'})
 }
 if(body.action==='accept-guest-consent'){
  if(room.status!=='live')return json({error:'Nightstream room is not live'},409)
  if(!membership||membership.role!=='guest'||!['approved','connected'].includes(membership.state)||body.consentAccepted!==true)return json({error:'Explicit guest consent and an approved guest invitation are required'},403)
  const {error}=await admin.from('nightstream_live_participants').update({consent_confirmed_at:new Date().toISOString()}).eq('room_id',room.id).eq('user_id',auth.user.id)
  if(error)return json({error:'Guest consent could not be recorded'},503)
  await admin.from('nightstream_audit_events').insert({actor_id:auth.user.id,event_type:'live.guest_consent_recorded',target_type:'room',target_id:room.id})
  return json({roomId:room.id,consentRecorded:true})
 }
 if(body.action==='leave'){
  if(isHost)return json({error:'The host must end the broadcast rather than leave an active room'},409)
  const {error}=await admin.from('nightstream_live_participants').update({state:'left',left_at:new Date().toISOString()}).eq('room_id',room.id).eq('user_id',auth.user.id)
  if(error)return json({error:'Unable to leave room'},503)
  return json({roomId:room.id,status:'left'})
 }
 return json({error:'Unsupported room action'},400)
})
