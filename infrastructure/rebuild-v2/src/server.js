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
function makeServer(options={}){
 const env=options.env||process.env, fetcher=options.fetchImpl||fetch;
 const role=options.role||env.SERVICE_ROLE||"api-gateway", name=options.serviceName||env.SERVICE_NAME||"tikora-"+role;
 const started=Date.now(), registry=serviceRegistry(env), base=String(env.TIKORA_SHARED_SUPABASE_URL||env.SUPABASE_URL||"").replace(/\/+$/,""), anon=env.TIKORA_SHARED_SUPABASE_CLIENT_KEY||env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_ANON_KEY||"", secret=env.TIKORA_SHARED_SERVICE_TOKEN||env.TIKORA_SERVICE_TOKEN||"";
 async function userFor(req){const authorization=req.headers.authorization||"";if(!authorization.startsWith("Bearer ")||!base||!anon)return {error:"Authentication required",status:401};const r=await fetcher(base+"/auth/v1/user",{headers:{apikey:anon,authorization},signal:AbortSignal.timeout(8000)});if(!r.ok)return {error:"Invalid or expired session",status:401};const user=await r.json();return user&&typeof user.id==="string"?{user,authorization}:{error:"Invalid session",status:401};}
 async function rest(path,authorization){const r=await fetcher(base+"/rest/v1/"+path,{headers:{apikey:anon,authorization,"content-type":"application/json"},signal:AbortSignal.timeout(10000)});return {status:r.status,body:await r.text()};}
 async function edge(fn,authorization,payload){const r=await fetcher(base+"/functions/v1/"+fn,{method:"POST",headers:{apikey:anon,authorization,"content-type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.text()};}
 async function domain(req,res,url,id){
  const auth=await userFor(req);if(auth.error)return send(res,auth.status,{error:auth.error,requestId:id},id);
  let result;
  if(role==="identity"&&req.method==="GET"&&url.pathname==="/v1/me"){
   const p=await rest("profiles?select=id,username,display_name,bio,avatar_url,creator_level,created_at&id=eq."+encodeURIComponent(auth.user.id),auth.authorization);
   if(p.status>=400)return send(res,p.status,{error:"Profile lookup failed",requestId:id},id);
   const w=await rest("wallets?select=coins&user_id=eq."+encodeURIComponent(auth.user.id),auth.authorization);
   return send(res,200,{user:{id:auth.user.id,email:auth.user.email||null},profile:parse(p.body)[0]||null,wallet:w.status<400?(parse(w.body)[0]||null):null},id);
  }
  if(role==="social"&&req.method==="GET"&&url.pathname==="/v1/feed"){
   const limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit")||20)));
   result=await rest("posts?select=id,author_id,body,media_url,media_type,topic,visibility,created_at&visibility=eq.public&order=created_at.desc&limit="+limit,auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(role==="notifications"&&req.method==="GET"&&url.pathname==="/v1/notifications"){
   const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit")||30)));
   result=await rest("user_notifications?select=id,notification_type,title,body,reference_id,read_at,created_at&order=created_at.desc&limit="+limit,auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(role==="commerce"&&req.method==="GET"&&url.pathname==="/v1/coin-packages"){
   result=await rest("wallet_topup_packages?select=id,label,coins,amount,currency_code,active&active=eq.true&order=amount.asc",auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(role==="commerce"&&req.method==="POST"){
   const edgeRoutes={"/v1/checkout/orders":"paypal-create-order","/v1/checkout/capture":"paypal-capture-order","/v1/paypal/public-config":"paypal-public-config","/v1/paypal/sandbox-wallet":"paypal-sandbox-wallet"};
   const functionName=edgeRoutes[url.pathname];
   if(functionName){let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
    result=await edge(functionName,auth.authorization,payload);return send(res,result.status,parse(result.body),id);}
  }
  if(role==="live"&&req.method==="POST"&&url.pathname==="/v1/token"){
   let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
   result=await edge("livekit-token",auth.authorization,payload);return send(res,result.status,parse(result.body),id);
  }
  return send(res,404,{error:"route_not_found",service:role,requestId:id},id);
 }
 async function gateway(req,res,url,id){
  if(req.method==="GET"&&url.pathname==="/v1/platform/status"){
   const checks=await Promise.all(ROLES.map(async r=>{if(!registry[r])return {service:r,status:"not_configured"};try{const h=await fetcher(registry[r]+"/health",{signal:AbortSignal.timeout(5000)});return {service:r,status:h.ok?"healthy":"unhealthy",httpStatus:h.status};}catch{return {service:r,status:"unreachable"};}}));
   const healthy=checks.filter(x=>x.status==="healthy").length, configured=checks.every(x=>x.status!=="not_configured");
   return send(res,configured&&healthy===ROLES.length?200:503,{platform:"Tikora",architecture:"unified-api-gateway",services:checks,healthyServices:healthy,totalServices:ROLES.length,status:configured&&healthy===ROLES.length?"healthy":"degraded"},id);
  }
  const match=url.pathname.match(/^\/v1\/(identity|social|live|messaging|media|commerce|notifications|moderation|admin)(\/.*)?$/);
  if(!match)return send(res,404,{error:"route_not_found",requestId:id},id);
  if(!["GET","POST","PATCH","DELETE"].includes(req.method))return send(res,405,{error:"method_not_allowed",requestId:id},id);
  const target=registry[match[1]];if(!target)return send(res,503,{error:"service_not_configured",service:match[1],requestId:id},id);
  const headers={"x-tikora-service-token":secret,"x-request-id":id};
  if(req.headers.authorization)headers.authorization=req.headers.authorization;
  if(req.headers["content-type"])headers["content-type"]=req.headers["content-type"];
  const body=["GET","HEAD"].includes(req.method)?undefined:await bodyOf(req);
  const upstream=await fetcher(target+"/v1"+(match[2]||"/")+url.search,{method:req.method,headers,...(body&&body.length?{body}:{}),signal:AbortSignal.timeout(20000)});
  res.writeHead(upstream.status,{"content-type":upstream.headers.get("content-type")||"application/json","cache-control":"no-store","x-request-id":id});res.end(await upstream.text());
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
   if(req.method==="GET"&&url.pathname==="/health")return send(res,200,{status:"ok",service:name,role,uptimeSeconds:Math.floor((Date.now()-started)/1000)},id);
   if(req.method==="GET"&&url.pathname==="/ready"){
    if(role==="api-gateway"){const missing=ROLES.filter(r=>!registry[r]);return send(res,missing.length?503:200,{status:missing.length?"not_ready":"ready",missingServices:missing},id);}
    const missing=[!secret&&"TIKORA_SHARED_SERVICE_TOKEN",!base&&"TIKORA_SHARED_SUPABASE_URL",!anon&&"TIKORA_SHARED_SUPABASE_CLIENT_KEY"].filter(Boolean);
    return send(res,missing.length?503:200,{status:missing.length?"not_ready":"ready",missing},id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/service-info")return send(res,200,{service:name,role,version:env.RELEASE_VERSION||"2.0.0",implementationStatus:"unified-routing",gateway:role==="api-gateway"},id);
   if(req.method==="GET"&&url.pathname==="/v1/capabilities"){
    const map={"api-gateway":["service-discovery","authenticated-routing","platform-health"],identity:["supabase-session-verification","profile","wallet-summary"],social:["public-feed"],live:["livekit-token-via-supabase-edge-function"],commerce:["coin-packages","paypal-checkout-via-supabase-edge-function","paypal-capture-via-supabase-edge-function","paypal-public-config","sandbox-wallet"],notifications:["user-notifications"]};
    return send(res,200,{service:role,capabilities:map[role]||["authenticated-service-boundary"]},id);
   }
   if(role==="api-gateway"){if(!secret)return send(res,503,{error:"gateway_service_token_not_configured",requestId:id},id);return await gateway(req,res,url,id);}
   if(!equalSecret(req.headers["x-tikora-service-token"],secret))return send(res,401,{error:"trusted_gateway_required",requestId:id},id);
   return await domain(req,res,url,id);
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
module.exports={makeServer,equalSecret,serviceRegistry,ROLES};
