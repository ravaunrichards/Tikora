"use strict";
const http=require("node:http");
const crypto=require("node:crypto");
const ROLES=["identity","social","live","messaging","media","commerce","notifications","moderation","admin"];
const ENV=Object.fromEntries(ROLES.map(r=>[r,r.toUpperCase()+"_SERVICE_URL"]));
const MAX_BODY=1024*1024;
function send(res,status,body,id){const text=JSON.stringify(body);res.writeHead(status,{"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(text),"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY","x-request-id":id});res.end(text);}
function bodyOf(req){return new Promise((resolve,reject)=>{const chunks=[];let size=0;req.on("data",c=>{size+=c.length;if(size>MAX_BODY){reject(Object.assign(new Error("Request body too large"),{statusCode:413}));req.destroy();return;}chunks.push(c);});req.on("end",()=>resolve(Buffer.concat(chunks)));req.on("error",reject);});}
function equalSecret(a,b){if(!a||!b)return false;const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}
function serviceRegistry(env){return Object.fromEntries(ROLES.map(r=>[r,env[ENV[r]]?String(env[ENV[r]]).replace(/\/+$/,""):null]));}
function parse(body){try{return JSON.parse(body);}catch{return {error:"invalid_upstream_response"};}}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
async function fetchWithRetry(fetcher,url,init={},options={}){
 const timeoutMs=options.timeoutMs||20000,retries=Number.isInteger(options.retries)?options.retries:1,retryStatuses=options.retryStatuses||[502,503,504],retryDelayMs=options.retryDelayMs??750;
 let lastError;
 for(let attempt=0;attempt<=retries;attempt++){
  try{
   const response=await fetcher(url,{...init,signal:AbortSignal.timeout(timeoutMs)});
   if(attempt<retries&&retryStatuses.includes(response.status)){
    try{await response.body?.cancel();}catch{}
    await delay(retryDelayMs);
    continue;
   }
   return response;
  }catch(error){
   lastError=error;
   if(attempt>=retries)throw error;
   await delay(retryDelayMs);
  }
 }
 throw lastError||new Error("upstream_request_failed");
}
function isPublicSupabaseApiKey(value){const key=typeof value==="string"?value.trim():"";if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;const parts=key.split(".");if(parts.length!==3)return false;try{return JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"))?.role==="anon";}catch{return false;}}
function resolvePublicSupabaseApiKey(env){const candidates=[env.SUPABASE_PUBLISHABLE_API_KEY,env.SUPABASE_PUBLIC_ANON_API_KEY,env.TIKORA_SHARED_SUPABASE_CLIENT_KEY,env.SUPABASE_PUBLISHABLE_KEY,env.SUPABASE_ANON_KEY];return candidates.map(value=>typeof value==="string"?value.trim():"").find(isPublicSupabaseApiKey)||"";}
function makeServer(options={}){
 const env=options.env||process.env, fetcher=options.fetchImpl||fetch;
 const role=options.role||env.SERVICE_ROLE||"api-gateway", name=options.serviceName||env.SERVICE_NAME||"tikora-"+role;
 const rawConfiguredRoles=String(env.SERVICE_ROLES||"");
 const configuredRoles=rawConfiguredRoles?rawConfiguredRoles.split(",").map(value=>value.trim()):[];
 const serviceRoles=role==="api-gateway"?[]:(configuredRoles.length?configuredRoles:(ROLES.includes(role)?[role]:[]));
 const invalidServiceRoles=configuredRoles.some(value=>!value||!ROLES.includes(value))||new Set(configuredRoles).size!==configuredRoles.length||(role!=="api-gateway"&&!ROLES.includes(role)&&configuredRoles.length===0);
 const started=Date.now(), registry=serviceRegistry(env), base=String(env.TIKORA_SHARED_SUPABASE_URL||env.SUPABASE_URL||"").replace(/\/+$/,""), anon=resolvePublicSupabaseApiKey(env), secret=env.TIKORA_SHARED_SERVICE_TOKEN||env.TIKORA_SERVICE_TOKEN||"";
 async function userFor(req){const authorization=req.headers.authorization||"";if(!authorization.startsWith("Bearer ")||!base||!anon)return {error:"Authentication required",status:401};const r=await fetcher(base+"/auth/v1/user",{headers:{apikey:anon,authorization},signal:AbortSignal.timeout(8000)});if(!r.ok)return {error:"Invalid or expired session",status:401};const user=await r.json();if(!user||typeof user.id!=="string")return {error:"Invalid session",status:401};const active=await fetcher(base+"/rest/v1/rpc/is_tikora_account_active",{method:"POST",headers:{apikey:anon,authorization,"content-type":"application/json"},body:JSON.stringify({p_user_id:user.id}),signal:AbortSignal.timeout(8000)});if(!active.ok)return {error:"Account status could not be verified",status:503};if(await active.json()!==true)return {error:"This Tikora account is not active",status:403};return {user,authorization};}
 async function rest(path,authorization,init={}){const headers={apikey:anon,authorization,"content-type":"application/json",...(init.headers||{})};const r=await fetcher(base+"/rest/v1/"+path,{...init,headers,signal:AbortSignal.timeout(10000)});return {status:r.status,body:await r.text()};}
 async function rpc(fn,authorization,payload={}){return rest("rpc/"+fn,authorization,{method:"POST",headers:{"prefer":"return=representation"},body:JSON.stringify(payload)});}
 async function edge(fn,authorization,payload){const r=await fetcher(base+"/functions/v1/"+fn,{method:"POST",headers:{apikey:anon,authorization,"content-type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.text()};}
 async function domain(req,res,url,id,domainRole=role){
  const auth=await userFor(req);if(auth.error)return send(res,auth.status,{error:auth.error,requestId:id},id);
  let result;
  if(domainRole==="identity"&&req.method==="GET"&&url.pathname==="/v1/me"){
   const p=await rest("profiles?select=id,username,display_name,bio,avatar_url,creator_level,created_at&id=eq."+encodeURIComponent(auth.user.id),auth.authorization);
   if(p.status>=400)return send(res,p.status,{error:"Profile lookup failed",requestId:id},id);
   const w=await rest("wallets?select=coins&user_id=eq."+encodeURIComponent(auth.user.id),auth.authorization);
   return send(res,200,{user:{id:auth.user.id,email:auth.user.email||null},profile:parse(p.body)[0]||null,wallet:w.status<400?(parse(w.body)[0]||null):null},id);
  }
  if(domainRole==="social"&&req.method==="GET"&&url.pathname==="/v1/feed"){
   const limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit")||20)));
   result=await rest("posts?select=id,author_id,body,media_url,media_type,topic,visibility,created_at&visibility=eq.public&order=created_at.desc&limit="+limit,auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(domainRole==="notifications"&&req.method==="GET"&&url.pathname==="/v1/notifications"){
   const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit")||30)));
   result=await rest("user_notifications?select=id,notification_type,title,body,reference_id,read_at,created_at&order=created_at.desc&limit="+limit,auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(domainRole==="commerce"&&req.method==="GET"&&url.pathname==="/v1/coin-packages"){
   result=await rest("wallet_topup_packages?select=id,label,coins,amount,currency_code,active&active=eq.true&order=amount.asc",auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(domainRole==="commerce"&&req.method==="POST"){
   const edgeRoutes={"/v1/checkout/orders":"paypal-create-order","/v1/checkout/capture":"paypal-capture-order","/v1/paypal/public-config":"paypal-public-config","/v1/paypal/sandbox-wallet":"paypal-sandbox-wallet"};
   const functionName=edgeRoutes[url.pathname];
   if(functionName){let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
    result=await edge(functionName,auth.authorization,payload);return send(res,result.status,parse(result.body),id);}
  }
  if(domainRole==="live"&&req.method==="POST"&&url.pathname==="/v1/token"){
   let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
   result=await edge("livekit-token",auth.authorization,payload);return send(res,result.status,parse(result.body),id);
  }
  if(domainRole==="media"&&req.method==="GET"&&url.pathname==="/v1/music/search"){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   const term=String(url.searchParams.get("term")||"").slice(0,500);
   if(!term.trim())return send(res,400,{error:"A music search term is required."},id);
   const limit=Math.min(60,Math.max(1,Number(url.searchParams.get("limit")||20)));
   const params=new URLSearchParams({term,limit:String(limit),sort:"Relevance",order:"desc"});
   const upstream=await fetcher("https://api.epidemicsound.com/v0/tracks/search?"+params.toString(),{headers:{accept:"application/json",authorization:"Bearer "+apiKey,"x-partner-user-id":crypto.createHash("sha256").update(auth.user.id).digest("hex")},signal:AbortSignal.timeout(12000)});
   const payload=await upstream.text();
   return send(res,upstream.status,parse(payload),id);
  }
  if(domainRole==="media"&&req.method==="GET"&&url.pathname==="/v1/music/collections"){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   const limit=Math.min(20,Math.max(1,Number(url.searchParams.get("limit")||20)));
   const params=new URLSearchParams({limit:String(limit),excludeField:"tracks"});
   const upstream=await fetcher("https://api.epidemicsound.com/v0/collections?"+params.toString(),{headers:{accept:"application/json",authorization:"Bearer "+apiKey},signal:AbortSignal.timeout(12000)});
   return send(res,upstream.status,parse(await upstream.text()),id);
  }
  const musicDownload=url.pathname.match(/^\/v1\/music\/tracks\/([A-Za-z0-9_-]{1,64})\/download$/);
  if(domainRole==="media"&&req.method==="GET"&&musicDownload){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   const quality=url.searchParams.get("quality")==="normal"?"normal":"high";
   const partnerUserId=crypto.createHash("sha256").update(auth.user.id).digest("hex");
   const details=await fetcher("https://api.epidemicsound.com/v0/tracks/"+encodeURIComponent(musicDownload[1])+"/download?format=mp3&quality="+quality,{headers:{accept:"application/json",authorization:"Bearer "+apiKey,"x-partner-user-id":partnerUserId},signal:AbortSignal.timeout(15000)});
   if(!details.ok)return send(res,details.status,parse(await details.text()),id);
   const download=await details.json();
   if(typeof download.url!=="string"||!download.url.startsWith("https://"))return send(res,502,{error:"Music provider returned an invalid download URL."},id);
   const audio=await fetcher(download.url,{signal:AbortSignal.timeout(60000)});
   if(!audio.ok)return send(res,502,{error:"Licensed music file could not be retrieved."},id);
   const bytes=Buffer.from(await audio.arrayBuffer());
   if(!bytes.length||bytes.length>50*1024*1024)return send(res,413,{error:"Licensed audio file exceeds the 50 MB limit."},id);
   res.writeHead(200,{"content-type":"audio/mpeg","content-length":bytes.length,"cache-control":"private, no-store","x-content-type-options":"nosniff","x-request-id":id});
   return res.end(bytes);
  }
  if(domainRole==="media"&&req.method==="POST"&&url.pathname==="/v1/music/usage"){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
   const trackIds=Array.isArray(payload.trackIds)?payload.trackIds.filter(x=>typeof x==="string"&&x.length<=64).slice(0,50):[];
   const platforms=["YOUTUBE","TWITTER","TWITCH","FACEBOOK","INSTAGRAM","TIKTOK","OTHER","LOCAL"];
   const platform=platforms.includes(payload.platform)?payload.platform:"OTHER";
   if(!trackIds.length)return send(res,400,{error:"At least one licensed track ID is required."},id);
   const upstream=await fetcher("https://api.epidemicsound.com/v0/usage",{method:"POST",headers:{accept:"application/json","content-type":"application/json",authorization:"Bearer "+apiKey,"x-partner-user-id":crypto.createHash("sha256").update(auth.user.id).digest("hex")},body:JSON.stringify({eventType:"EXPORTED",platform,trackIds}),signal:AbortSignal.timeout(15000)});
   const text=await upstream.text();
   return upstream.ok?send(res,200,{reported:true,providerResponse:text?parse(text):null},id):send(res,upstream.status,parse(text),id);
  }
  const jsonBody=async()=>{try{const raw=await bodyOf(req);return raw.length?JSON.parse(raw.toString("utf8")):{};}catch{return null;}};
  const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if(domainRole==="messaging"){
   if(req.method==="GET"&&url.pathname==="/v1/conversations"){
    const limit=Math.min(200,Math.max(1,Number(url.searchParams.get("limit")||100)));
    result=await rest("dm_messages?select=id,sender_id,recipient_id,body,media_path,media_type,created_at,read_at&or=(sender_id.eq."+auth.user.id+",recipient_id.eq."+auth.user.id+")&order=created_at.desc&limit="+limit,auth.authorization);
    if(result.status>=400)return send(res,result.status,parse(result.body),id);
    const messages=Array.isArray(parse(result.body))?parse(result.body):[],byPeer=new Map();
    for(const message of messages){const peer=message.sender_id===auth.user.id?message.recipient_id:message.sender_id;let item=byPeer.get(peer);if(!item){item={peer_id:peer,last_message:message,unread_count:0,updated_at:message.created_at};byPeer.set(peer,item);}if(message.recipient_id===auth.user.id&&!message.read_at)item.unread_count++;}
    const conversations=[...byPeer.values()].sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));
    if(conversations.length){
     const peerIds=conversations.map(item=>item.peer_id);
     const profiles=await rest("profiles?select=id,username,display_name,avatar_url&id=in.("+peerIds.join(",")+")",auth.authorization);
     if(profiles.status<400){
      const profileRows=parse(profiles.body),profileMap=new Map((Array.isArray(profileRows)?profileRows:[]).map(profile=>[profile.id,profile]));
      for(const conversation of conversations)conversation.peer_profile=profileMap.get(conversation.peer_id)||null;
     }
    }
    return send(res,200,{conversations},id);
   }
   const conversation=url.pathname.match(/^\/v1\/conversations\/([0-9a-f-]{36})\/messages$/i);
   if(req.method==="GET"&&conversation&&uuidPattern.test(conversation[1])){
    const peer=conversation[1];if(peer===auth.user.id)return send(res,400,{error:"Cannot open a conversation with yourself"},id);
    const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit")||50)));
    const filter="or=(and(sender_id.eq."+auth.user.id+",recipient_id.eq."+peer+"),and(sender_id.eq."+peer+",recipient_id.eq."+auth.user.id+"))";
    result=await rest("dm_messages?select=id,sender_id,recipient_id,body,media_path,media_type,created_at,read_at&"+filter+"&order=created_at.desc&limit="+limit,auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="POST"&&url.pathname==="/v1/messages"){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    const recipient=String(payload.recipient_id||"");const body=typeof payload.body==="string"?payload.body.trim():"";const media=typeof payload.media_path==="string"?payload.media_path.trim():null;const mediaType=typeof payload.media_type==="string"?payload.media_type.trim():null;
    const allowedMediaTypes=new Set(["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","audio/mpeg","audio/mp3","audio/mp4","audio/x-m4a","audio/m4a","audio/aac","audio/x-aac","audio/wav","audio/x-wav","audio/wave","audio/ogg","audio/webm"]);
    if(!uuidPattern.test(recipient)||recipient===auth.user.id)return send(res,400,{error:"A valid recipient_id is required"},id);
    if(media&&!media.startsWith("messages/"+auth.user.id+"/"))return send(res,403,{error:"Message media must belong to the authenticated sender"},id);
    if(!body&&!media)return send(res,400,{error:"A message or media attachment is required"},id);
    if(body.length>4000||media&&media.length>1000)return send(res,400,{error:"Message content exceeds the allowed length"},id);
    if(mediaType&&(!media||!allowedMediaTypes.has(mediaType)))return send(res,400,{error:"Unsupported message media type"},id);
    result=await rest("dm_messages",auth.authorization,{method:"POST",headers:{"prefer":"return=representation"},body:JSON.stringify({sender_id:auth.user.id,recipient_id:recipient,body,media_path:media,media_type:mediaType})});
    return send(res,result.status,parse(result.body),id);
   }
   const readMatch=url.pathname.match(/^\/v1\/messages\/([0-9a-f-]{36})\/read$/i);
   if(req.method==="PATCH"&&readMatch&&uuidPattern.test(readMatch[1])){
    result=await rest("dm_messages?id=eq."+readMatch[1]+"&recipient_id=eq."+auth.user.id,auth.authorization,{method:"PATCH",headers:{"prefer":"return=representation"},body:JSON.stringify({read_at:new Date().toISOString()})});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/inbox/preferences"){
    const peer=String(url.searchParams.get("peer_id")||"");
    if(!uuidPattern.test(peer)||peer===auth.user.id)return send(res,400,{error:"A valid peer_id is required"},id);
    result=await rest("tikora_inbox_preferences?select=peer_id,muted_messages,muted_calls,pinned,bubble_style,alert_tone,updated_at&user_id=eq."+auth.user.id+"&peer_id=eq."+peer,auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="PATCH"&&url.pathname==="/v1/inbox/preferences"){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    if(!uuidPattern.test(String(payload.peer_id||"")))return send(res,400,{error:"A valid peer_id is required"},id);
    result=await rpc("set_tikora_inbox_preferences",auth.authorization,{p_peer_id:payload.peer_id,p_muted_messages:payload.muted_messages,p_muted_calls:payload.muted_calls,p_pinned:payload.pinned,p_bubble_style:payload.bubble_style||"classic",p_alert_tone:payload.alert_tone||"default"});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/blocks"){
    result=await rest("blocks?select=blocked_id,created_at&blocker_id=eq."+auth.user.id+"&order=created_at.desc",auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
   const blockMatch=url.pathname.match(/^\/v1\/blocks\/([0-9a-f-]{36})$/i);
   if(blockMatch&&uuidPattern.test(blockMatch[1])&&["POST","DELETE"].includes(req.method)){
    if(blockMatch[1]===auth.user.id)return send(res,400,{error:"You cannot block yourself"},id);
    result=await rpc(req.method==="POST"?"block_tikora_user":"unblock_tikora_user",auth.authorization,{p_blocked_id:blockMatch[1]});
    return send(res,result.status,parse(result.body),id);
   }
  }
  if(domainRole==="moderation"){
   if(req.method==="POST"&&url.pathname==="/v1/reports"){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    if(!uuidPattern.test(String(payload.reported_user_id||"")))return send(res,400,{error:"A valid reported_user_id is required"},id);
    result=await rpc("submit_tikora_user_report",auth.authorization,{p_reported_user_id:payload.reported_user_id,p_reason:payload.reason,p_details:payload.details||null,p_source:payload.source||"profile"});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/reports"){
    result=await rest("tikora_user_reports?select=id,reported_user_id,reason,details,source,status,created_at&reporter_id=eq."+auth.user.id+"&order=created_at.desc&limit=50",auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
  }
  if(domainRole==="admin"){
   if(req.method==="GET"&&url.pathname==="/v1/dashboard"){result=await rpc("admin_get_dashboard",auth.authorization);return send(res,result.status,parse(result.body),id);}
   if(req.method==="GET"&&url.pathname==="/v1/reports"){result=await rpc("admin_list_reports",auth.authorization);return send(res,result.status,parse(result.body),id);}
   const reportMatch=url.pathname.match(/^\/v1\/reports\/([0-9a-f-]{36})$/i);
   if(req.method==="PATCH"&&reportMatch&&uuidPattern.test(reportMatch[1])){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    result=await rpc("admin_update_report",auth.authorization,{p_report_id:reportMatch[1],p_status:payload.status});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/accounts"){
    result=await rpc("admin_list_accounts",auth.authorization,{p_search:String(url.searchParams.get("search")||"").slice(0,120)});
    return send(res,result.status,parse(result.body),id);
   }
   const accountMatch=url.pathname.match(/^\/v1\/accounts\/([0-9a-f-]{36})\/status$/i);
   if(req.method==="PATCH"&&accountMatch&&uuidPattern.test(accountMatch[1])){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    result=await rpc("admin_set_account_status",auth.authorization,{p_user_id:accountMatch[1],p_status:payload.status,p_reason:payload.reason||""});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/audit-log"){result=await rpc("admin_list_audit_log",auth.authorization);return send(res,result.status,parse(result.body),id);}
  }
  return send(res,404,{error:"route_not_found",service:domainRole,requestId:id},id);
 }
 async function gateway(req,res,url,id){
  if(req.method==="GET"&&url.pathname==="/v1/platform/status"){
   const targets=[...new Set(Object.values(registry).filter(Boolean))];
   const healthByTarget=Object.fromEntries(await Promise.all(targets.map(async target=>{try{const h=await fetchWithRetry(fetcher,target+"/health",{}, {timeoutMs:15000,retries:1});return [target,{status:h.ok?"healthy":"unhealthy",httpStatus:h.status}];}catch{return [target,{status:"unreachable"}];}})));
   const checks=ROLES.map(r=>!registry[r]?{service:r,status:"not_configured"}:{service:r,...healthByTarget[registry[r]]});
   const healthy=checks.filter(x=>x.status==="healthy").length, configured=checks.every(x=>x.status!=="not_configured");
   return send(res,configured&&healthy===ROLES.length?200:503,{platform:"Tikora",architecture:"unified-api-gateway",services:checks,healthyServices:healthy,totalServices:ROLES.length,status:configured&&healthy===ROLES.length?"healthy":"degraded"},id);
  }
  const match=url.pathname.match(/^\/v1\/(identity|social|live|messaging|media|commerce|notifications|moderation|admin)(\/.*)?$/);
  if(!match)return send(res,404,{error:"route_not_found",requestId:id},id);
  if(!["GET","POST","PATCH","DELETE"].includes(req.method))return send(res,405,{error:"method_not_allowed",requestId:id},id);
  const target=registry[match[1]];if(!target)return send(res,503,{error:"service_not_configured",service:match[1],requestId:id},id);
  const headers={"x-tikora-service-token":secret,"x-request-id":id,"x-tikora-domain-role":match[1]};
  if(req.headers.authorization)headers.authorization=req.headers.authorization;
  if(req.headers["content-type"])headers["content-type"]=req.headers["content-type"];
  const body=["GET","HEAD"].includes(req.method)?undefined:await bodyOf(req);
  const upstream=await fetchWithRetry(fetcher,target+"/v1"+(match[2]||"/")+url.search,{method:req.method,headers,...(body&&body.length?{body}:{}),},{timeoutMs:20000,retries:req.method==="GET"?1:0});
   const upstreamBytes=Buffer.from(await upstream.arrayBuffer());
   const responseHeaders={"content-type":upstream.headers.get("content-type")||"application/json","cache-control":"no-store","x-request-id":id};
   res.writeHead(upstream.status,responseHeaders);res.end(upstreamBytes);
 }
 const server=http.createServer(async(req,res)=>{
  const id=req.headers["x-request-id"]||crypto.randomUUID(),url=new URL(req.url||"/","http://localhost");
  const origins=String(env.CORS_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean),origin=req.headers.origin;
  if(origin&&(origins.includes("*")||origins.includes(origin))){res.setHeader("access-control-allow-origin",origin);res.setHeader("vary","Origin");}
  else if(!origin&&!origins.length)res.setHeader("access-control-allow-origin","*");
  res.setHeader("access-control-allow-headers","authorization, apikey, content-type, x-request-id");
  res.setHeader("access-control-allow-methods","GET, POST, PATCH, DELETE, OPTIONS");
  if(req.method==="OPTIONS"){res.writeHead(204);return res.end();}
  try{
   if(req.method==="POST"&&url.pathname==="/livekit/webhook"){
    const apiKey=env.LIVEKIT_API_KEY||"",apiSecret=env.LIVEKIT_API_SECRET||"";
    if(!apiKey||!apiSecret)return send(res,503,{error:"livekit_webhook_not_configured",requestId:id},id);
    const authorization=req.headers.authorization||"";
    if(!authorization)return send(res,401,{error:"livekit_webhook_authorization_required",requestId:id},id);
    const raw=await bodyOf(req);
    let event;
    try{
     const {WebhookReceiver}=await import("livekit-server-sdk");
     event=await new WebhookReceiver(apiKey,apiSecret).receive(raw.toString("utf8"),authorization);
    }catch(error){
     console.warn(JSON.stringify({event:"livekit_webhook_rejected",requestId:id,reason:error.message||"signature_verification_failed"}));
     return send(res,401,{error:"invalid_livekit_webhook_signature",requestId:id},id);
    }
    const eventName=typeof event.event==="string"&&event.event?event.event:"unknown";
    console.log(JSON.stringify({event:"livekit_webhook_received",requestId:id,livekitEvent:eventName,roomName:event.room?.name||null,webhookEventId:event.id||null}));
    return send(res,200,{received:true,event:eventName},id);
   }
   if(req.method==="GET"&&["/api","/api/"].includes(url.pathname))return send(res,200,{name:"Tikora API",service:name,role,version:env.RELEASE_VERSION||"2.0.0",status:"available",health:"/api/health",readiness:"/api/ready",capabilities:"/v1/capabilities",platformStatus:role==="api-gateway"?"/v1/platform/status":null,routes:role==="api-gateway"?ROLES.map(service=>"/v1/"+service+"/*"):undefined},id);
   if(req.method==="GET"&&["/","/health","/api/health"].includes(url.pathname))return send(res,200,{status:"ok",service:name,role,uptimeSeconds:Math.floor((Date.now()-started)/1000),healthPath:"/health",readinessPath:"/ready"},id);
   if(req.method==="GET"&&["/ready","/api/ready"].includes(url.pathname)){
    if(role==="api-gateway"){
     const missingServices=ROLES.filter(r=>!registry[r]);
     const missingConfiguration=secret?[]:["TIKORA_SHARED_SERVICE_TOKEN or TIKORA_SERVICE_TOKEN"];
     const notReady=missingServices.length>0||missingConfiguration.length>0;
     return send(res,notReady?503:200,{status:notReady?"not_ready":"ready",missingServices,missingConfiguration},id);
    }
    const missing=[!secret&&"TIKORA_SHARED_SERVICE_TOKEN",!base&&"TIKORA_SHARED_SUPABASE_URL",!anon&&"SUPABASE_PUBLISHABLE_API_KEY (or SUPABASE_PUBLIC_ANON_API_KEY)",invalidServiceRoles&&"SERVICE_ROLES (valid, unique TIKORA role names)"].filter(Boolean);
    return send(res,missing.length?503:200,{status:missing.length?"not_ready":"ready",missing,serviceRoles},id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/service-info")return send(res,200,{service:name,role,serviceRoles:role==="api-gateway"?ROLES:serviceRoles,version:env.RELEASE_VERSION||"2.0.0",implementationStatus:"unified-routing",gateway:role==="api-gateway"},id);
   if(req.method==="GET"&&url.pathname==="/v1/capabilities"){
    const map={"api-gateway":["service-discovery","authenticated-routing","platform-health"],identity:["supabase-session-verification","profile","wallet-summary"],social:["public-feed"],live:["livekit-token-via-supabase-edge-function"],commerce:["coin-packages","paypal-checkout-via-supabase-edge-function","paypal-capture-via-supabase-edge-function","paypal-public-config","sandbox-wallet"],notifications:["user-notifications"],messaging:["direct-messages","conversation-list","read-receipts","inbox-preferences","user-block-controls"],moderation:["user-reports","report-history"],admin:["moderation-queue","account-status-controls","admin-audit-log","admin-dashboard"],media:["licensed-music-catalogue","licensed-track-download","licensed-export-reporting"]};
    const selectedRoles=role==="api-gateway"?ROLES:serviceRoles;
    const capabilitiesByRole=Object.fromEntries(selectedRoles.map(serviceRole=>[serviceRole,map[serviceRole]||["authenticated-service-boundary"]]));
    const capabilities=role==="api-gateway"?(map[role]||["service-discovery","authenticated-routing","platform-health"]):[...new Set(Object.values(capabilitiesByRole).flat())];
    return send(res,200,{service:role,serviceRoles:selectedRoles,capabilities,capabilitiesByRole},id);
   }
   if(role==="api-gateway"){if(!secret)return send(res,503,{error:"gateway_service_token_not_configured",requestId:id},id);return await gateway(req,res,url,id);}
   if(!equalSecret(req.headers["x-tikora-service-token"],secret))return send(res,401,{error:"trusted_gateway_required",requestId:id},id);
   const requestedRole=String(req.headers["x-tikora-domain-role"]||role);
   if(invalidServiceRoles||!serviceRoles.includes(requestedRole))return send(res,403,{error:"domain_role_not_allowed",requestId:id},id);
   return await domain(req,res,url,id,requestedRole);
  }catch(error){const status=Number.isInteger(error.statusCode)?error.statusCode:502;console.error(JSON.stringify({event:"request_failed",service:name,requestId:id,message:error.message||"unknown_error"}));return send(res,status,{error:status===413?"payload_too_large":"upstream_unavailable",requestId:id},id);}
 });
 return server;
}
if(require.main===module){
 const role=process.env.SERVICE_ROLE||"api-gateway",name=process.env.SERVICE_NAME||"tikora-"+role,port=Number(process.env.PORT||10000),server=makeServer({role,serviceName:name});
 server.listen(port,"0.0.0.0",()=>console.log(JSON.stringify({event:"service_started",service:name,role,port})));
 function stop(signal){console.log(JSON.stringify({event:"shutdown",service:name,signal}));server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),10000).unref();}
 process.on("SIGTERM",()=>stop("SIGTERM"));process.on("SIGINT",()=>stop("SIGINT"));
}
module.exports={makeServer,equalSecret,serviceRegistry,ROLES,isPublicSupabaseApiKey,resolvePublicSupabaseApiKey};
