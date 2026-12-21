import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,x-client-info,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS' };
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 const authorization=req.headers.get('Authorization')??'';
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!authorization||!url||!anon||!service)return json({error:'Ad event service is not configured'},503);
 const user=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authError}=await user.auth.getUser();
 if(authError||!auth.user)return json({error:'Sign in required'},401);
 let body:{campaignId?:string;creativeId?:string;eventType?:string;eventKey?:string};
 try{body=await req.json()}catch{return json({error:'Invalid request'},400)}
 if(!/^[0-9a-f-]{36}$/i.test(body.campaignId??'')||!/^[0-9a-f-]{36}$/i.test(body.creativeId??'')||!['impression','click','conversion'].includes(body.eventType??''))return json({error:'Invalid ad event'},400);
 const eventKey=/^[0-9a-f-]{36}$/i.test(body.eventKey??'')?body.eventKey!:crypto.randomUUID();
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:eligibility,error:eligibilityError}=await admin.from('live_ranking_age_verification').select('is_eligible').eq('user_id',auth.user.id).maybeSingle();
 if(eligibilityError||eligibility?.is_eligible!==true)return json({error:'Sponsored ads require verified adult eligibility'},403);
 const {error}=await admin.rpc('marketplace_record_ad_event',{p_campaign_id:body.campaignId,p_creative_id:body.creativeId,p_event_type:body.eventType,p_event_key:eventKey,p_viewer_id:auth.user.id});
 if(error)return json({error:error.message},409);
 return json({success:true,eventKey});
});
