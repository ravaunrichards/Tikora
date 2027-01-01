"use strict";
const http=require("node:http");
const crypto=require("node:crypto");
const {send,bodyOf,parse,delay,fetchWithRetry}=require("./shared/http");
const {equalSecret,isPublicSupabaseApiKey,resolvePublicSupabaseApiKey}=require("./shared/security");
const {ROLES,serviceRegistry}=require("./shared/service-registry");
const {featureModules}=require("./modules");
const MAX_BODY=1024*1024;






,options={}){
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


function makeServer(options={}){
 const env=options.env||process.env, fetcher=options.fetchImpl||fetch;
 const role=options.role||env.SERVICE_ROLE||"api-gateway", name=options.serviceName||env.SERVICE_NAME||"tikora-"+role;
 const rawConfiguredRoles=String(env.SERVICE_ROLES||"");
 const configuredRoles=rawConfiguredRoles?rawConfiguredRoles.split(",").map(value=>value.trim()):[];
 const serviceRoles=role==="api-gateway"?[]:(configuredRoles.length?configuredRoles:(ROLES.includes(role)?[role]:[]));
 const invalidServiceRoles=configuredRoles.some(value=>!value||!ROLES.includes(value))||new Set(configuredRoles).size!==configuredRoles.length||(role.endsWith("-runtime")&&configuredRoles.length===0);
 const started=Date.now(), registry=serviceRegistry(env), base=String(env.TIKORA_SHARED_SUPABASE_URL||env.SUPABASE_URL||"").replace(/\/+$/,""), anon=resolvePublicSupabaseApiKey(env), secret=env.TIKORA_SHARED_SERVICE_TOKEN||env.TIKORA_SERVICE_TOKEN||"";
 async function userFor(req){const authorization=req.headers.authorization||"";if(!authorization.startsWith("Bearer ")||!base||!anon)return {error:"Authentication required",status:401};const r=await fetcher(base+"/auth/v1/user",{headers:{apikey:anon,authorization},signal:AbortSignal.timeout(8000)});if(!r.ok)return {error:"Invalid or expired session",status:401};const user=await r.json();if(!user||typeof user.id!=="string")return {error:"Invalid session",status:401};const active=await fetcher(base+"/rest/v1/rpc/is_tikora_account_active",{method:"POST",headers:{apikey:anon,authorization,"content-type":"application/json"},body:JSON.stringify({p_user_id:user.id}),signal:AbortSignal.timeout(8000)});if(!active.ok)return {error:"Account status could not be verified",status:503};if(await active.json()!==true)return {error:"This Tikora account is not active",status:403};return {user,authorization};}
 async function rest(path,authorization,init={}){const headers={apikey:anon,authorization,"content-type":"application/json",...(init.headers||{})};const r=await fetcher(base+"/rest/v1/"+path,{...init,headers,signal:AbortSignal.timeout(10000)});return {status:r.status,body:await r.text()};}
 async function rpc(fn,authorization,payload={}){return rest("rpc/"+fn,authorization,{method:"POST",headers:{"prefer":"return=representation"},body:JSON.stringify(payload)});}
 async function edge(fn,authorization,payload){const r=await fetcher(base+"/functions/v1/"+fn,{method:"POST",headers:{apikey:anon,authorization,"content-type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.text()};}
 async function domain(req,res,url,id,domainRole=role){
  const auth=await userFor(req);if(auth.error)return send(res,auth.status,{error:auth.error,requestId:id},id);
 async function domain(req,res,url,id,domainRole=role){
  const auth=await userFor(req);if(auth.error)return send(res,auth.status,{error:auth.error,requestId:id},id);
  let result;
    const jsonBody=async()=>{try{const raw=await bodyOf(req);return raw.length?JSON.parse(raw.toString("utf8")):{};}catch{return null;}};
  const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  const handler=featureModules[domainRole];
  if(!handler)return send(res,404,{error:"route_not_found",service:domainRole,requestId:id},id);
  const result=await handler({req,res,url,id,domainRole,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern});
  return result||send(res,404,{error:"route_not_found",service:domainRole,requestId:id},id);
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
