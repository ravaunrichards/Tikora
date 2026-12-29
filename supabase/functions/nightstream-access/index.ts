import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}})

Deno.serve(async(request:Request)=>{
 if(request.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
 if(request.method!=='POST')return json({error:'Method not allowed'},405)
 const authorization=request.headers.get('Authorization'),url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 if(!authorization||!url||!anon||!service)return json({error:'Access service is not configured'},503)
 const caller=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}})
 const {data:auth,error:authError}=await caller.auth.getUser()
 if(authError||!auth.user)return json({error:'Valid sign-in required'},401)
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:owner,error:ownerError}=await admin.from('tikora_admins').select('user_id').eq('user_id',auth.user.id).eq('role','super_admin').maybeSingle()
 if(ownerError)return json({error:'Administrator access could not be verified'},503)
 if(owner){await admin.from('nightstream_audit_events').insert({actor_id:auth.user.id,event_type:'admin.access_check',target_type:'platform'});return json({allowed:true,administrator:true,reason:'Owner administrator access granted.',sections:['home','discover','videos','creators','live','chat','settings','admin']})}
 const {data:age,error:ageError}=await admin.from('nightstream_age_assurance').select('status,jurisdiction_allowed,verified_at,expires_at').eq('user_id',auth.user.id).maybeSingle()
 if(ageError)return json({allowed:false,administrator:false,reason:'Age verification could not be checked. Access remains locked.',sections:[]},503)
 const now=Date.now(),verifiedAt=age?.verified_at?Date.parse(age.verified_at):0,expiresAt=age?.expires_at?Date.parse(age.expires_at):0
 const valid=age?.status==='verified'&&age.jurisdiction_allowed===true&&Number.isFinite(verifiedAt)&&verifiedAt<=now&&Number.isFinite(expiresAt)&&expiresAt>now
 if(!valid)return json({allowed:false,administrator:false,reason:'A current, trusted 18+ age-assurance result approved for your jurisdiction is required. Self-declared age is not sufficient.',sections:[]})
 return json({allowed:true,administrator:false,reason:'18+ eligibility verified.',sections:['home','discover','videos','creators','live','chat','settings']})
})
