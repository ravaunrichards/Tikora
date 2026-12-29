import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { AccessToken } from 'npm:livekit-server-sdk@2.21.0'
import { createLiveKitRoomService, getLiveKitProviderConfig } from '../_shared/livekit.ts'

const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}})

Deno.serve(async(request:Request)=>{
 if(request.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
 if(request.method!=='POST')return json({error:'Method not allowed'},405)
 const authorization=request.headers.get('Authorization'),url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 if(!authorization||!url||!anon||!service)return json({error:'Nightstream media service is not configured'},503)
 let liveKit
 try{liveKit=getLiveKitProviderConfig()}catch(e){return json({error:e instanceof Error?e.message:'LiveKit provider is not configured'},503)}
 const caller=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}})
 const {data:auth,error:authError}=await caller.auth.getUser()
 if(authError||!auth.user)return json({error:'Valid sign-in required'},401)
 const body=await request.json().catch(()=>null) as {roomId?:string}|null
 if(!body?.roomId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.roomId))return json({error:'Valid Nightstream room ID required'},400)
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:owner,error:ownerError}=await admin.from('tikora_admins').select('user_id').eq('user_id',auth.user.id).eq('role','super_admin').maybeSingle()
 if(ownerError)return json({error:'Administrator access could not be verified'},503)
 const isAdmin=Boolean(owner)
 let validAge=false
 if(!isAdmin){
  const {data:age,error:ageError}=await admin.from('nightstream_age_assurance').select('status,jurisdiction_allowed,verified_at,expires_at').eq('user_id',auth.user.id).maybeSingle()
  if(ageError)return json({error:'Participant eligibility could not be verified'},503)
  validAge=age?.status==='verified'&&age.jurisdiction_allowed===true&&Boolean(age.verified_at)&&Date.parse(age.verified_at!)<=Date.now()&&Boolean(age.expires_at)&&Date.parse(age.expires_at!)>Date.now()
 }
 if(!isAdmin&&!validAge)return json({error:'Current verified 18+ eligibility is required'},403)
 const {data:room,error:roomError}=await admin.from('nightstream_live_rooms').select('id,room_key,host_id,status').eq('id',body.roomId).maybeSingle()
 if(roomError||!room||!['initializing','live'].includes(room.status))return json({error:'Nightstream room is not available'},404)
 const {data:member,error:memberError}=await admin.from('nightstream_live_participants').select('role,state,can_publish,consent_confirmed_at').eq('room_id',room.id).eq('user_id',auth.user.id).maybeSingle()
 if(memberError||!member||!['approved','connected'].includes(member.state))return json({error:'Room invitation or membership is not approved'},403)
 if(member.role==='host'&&room.host_id!==auth.user.id)return json({error:'Host identity mismatch'},403)
 if(member.role==='guest'&&(!member.consent_confirmed_at||member.can_publish!==true))return json({error:'Guest consent and publisher approval are required'},403)
 if(room.status==='live'&&member.role!=='host'&&!isAdmin){
  let participants
  try{participants=await createLiveKitRoomService(liveKit).listParticipants(room.room_key)}catch(e){console.error('Nightstream host presence lookup failed',e);return json({error:'Host presence could not be verified'},503)}
  const hostConnected=participants.some(p=>{try{const metadata=JSON.parse(p.metadata||'{}');return metadata.product==='nightstream'&&metadata.userId===room.host_id&&metadata.role==='host'}catch{return false}})
  if(!hostConnected)return json({error:'The host is no longer connected to this broadcast'},409)
 }
 const canPublish=member.role==='host'||(member.role==='guest'&&member.can_publish===true),canSubscribe=['host','guest','moderator','viewer'].includes(member.role)
 const identity=auth.user.id+'-'+crypto.randomUUID()
 const token=new AccessToken(liveKit.apiKey,liveKit.apiSecret,{identity,ttl:'10m',metadata:JSON.stringify({product:'nightstream',userId:auth.user.id,roomId:room.id,role:member.role})})
 token.addGrant({roomJoin:true,room:room.room_key,canPublish,canSubscribe,canPublishData:true})
 await admin.from('nightstream_audit_events').insert({actor_id:auth.user.id,event_type:'live.token_issued',target_type:'room',target_id:room.id,metadata:{role:member.role}})
 return json({url:liveKit.url,token:await token.toJwt(),expiresIn:600})
})
