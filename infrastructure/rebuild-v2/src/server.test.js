"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {makeServer}=require("./server");

async function withServer(env,run,role=env.SERVICE_ROLE||"api-gateway",fetchImpl=fetch){
 const server=makeServer({env:{...process.env,...env,PORT:"0"},role,serviceName:env.SERVICE_NAME||"tikora-webhook-test",fetchImpl});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{return await run("http://127.0.0.1:"+server.address().port);}
 finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}


test("API root returns public service discovery metadata instead of 404",async()=>{
 const env={TIKORA_SHARED_SERVICE_TOKEN:"test-internal-token"};
 for(const role of ["identity","social","live","messaging","media","commerce","notifications","moderation","admin"]){env[role.toUpperCase()+"_SERVICE_URL"]="https://"+role+".example.test";}
 await withServer(env,async base=>{
  for(const route of ["/api","/api/"]){
   const response=await fetch(base+route);
   assert.equal(response.status,200);
   const payload=await response.json();
   assert.equal(payload.name,"Tikora API");
   assert.equal(payload.status,"available");
   assert.equal(payload.health,"/api/health");
   assert.equal(payload.readiness,"/api/ready");
   assert.equal(payload.platformStatus,"/v1/platform/status");
   assert.ok(payload.routes.includes("/v1/identity/*"));
  }
 },"api-gateway");
});

test("LiveKit webhook route fails closed when signing credentials are missing",async()=>{
 await withServer({LIVEKIT_API_KEY:"",LIVEKIT_API_SECRET:""},async base=>{
  const response=await fetch(base+"/livekit/webhook",{method:"POST",headers:{"content-type":"application/webhook+json"},body:"{}"});
  assert.equal(response.status,503);
  assert.equal((await response.json()).error,"livekit_webhook_not_configured");
 });
});

test("LiveKit webhook route requires the signed Authorization header",async()=>{
 await withServer({LIVEKIT_API_KEY:"test-api-key",LIVEKIT_API_SECRET:"test-api-secret"},async base=>{
  const response=await fetch(base+"/livekit/webhook",{method:"POST",headers:{"content-type":"application/webhook+json"},body:"{}"});
  assert.equal(response.status,401);
  assert.equal((await response.json()).error,"livekit_webhook_authorization_required");
 });
});

test("root and API health aliases are public for protected domain services",async()=>{
 await withServer({SERVICE_ROLE:"identity",SERVICE_NAME:"tikora-identity-test"},async base=>{
  for(const route of ["/","/health","/api/health"]){
   const response=await fetch(base+route);
   assert.equal(response.status,200,route+" should be an unauthenticated liveness route");
   const payload=await response.json();
   assert.equal(payload.status,"ok");
   assert.equal(payload.role,"identity");
   assert.equal(payload.healthPath,"/health");
  }
 },"identity");
});

test("API readiness alias reports missing domain configuration without leaking secrets",async()=>{
 await withServer({
  SERVICE_ROLE:"identity",
  TIKORA_SHARED_SERVICE_TOKEN:"",
  TIKORA_SHARED_SUPABASE_URL:"",
  SUPABASE_URL:"",
  SUPABASE_PUBLISHABLE_API_KEY:""
 },async base=>{
  for(const route of ["/ready","/api/ready"]){
   const response=await fetch(base+route);
   assert.equal(response.status,503);
   const payload=await response.json();
   assert.equal(payload.status,"not_ready");
   assert.ok(payload.missing.includes("TIKORA_SHARED_SERVICE_TOKEN"));
   assert.ok(payload.missing.includes("TIKORA_SHARED_SUPABASE_URL"));
  }
 },"identity");
});

test("domain application routes still reject requests without the trusted gateway token",async()=>{
 await withServer({
  SERVICE_ROLE:"identity",
  TIKORA_SERVICE_TOKEN:"test-internal-service-token"
 },async base=>{
  const response=await fetch(base+"/v1/me");
  assert.equal(response.status,401);
  assert.equal((await response.json()).error,"trusted_gateway_required");
 },"identity");
});

test("gateway readiness requires its internal token as well as every upstream URL",async()=>{
 const env={
  TIKORA_SHARED_SERVICE_TOKEN:"",
  TIKORA_SERVICE_TOKEN:""
 };
 for(const role of ["identity","social","live","messaging","media","commerce","notifications","moderation","admin"]){
  env[role.toUpperCase()+"_SERVICE_URL"]="https://"+role+".example.test";
 }
 await withServer(env,async base=>{
  for(const route of ["/ready","/api/ready"]){
   const response=await fetch(base+route);
   assert.equal(response.status,503);
   const payload=await response.json();
   assert.equal(payload.status,"not_ready");
   assert.deepEqual(payload.missingServices,[]);
   assert.ok(payload.missingConfiguration.includes("TIKORA_SHARED_SERVICE_TOKEN or TIKORA_SERVICE_TOKEN"));
  }
 },"api-gateway");
});


test("gateway platform status retries transient cold-start health failures",async()=>{
 const env={TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token"};
 for(const role of ["identity","social","live","messaging","media","commerce","notifications","moderation","admin"]){env[role.toUpperCase()+"_SERVICE_URL"]="https://"+role+".example.test";}
 const calls=new Map();
 const fetchImpl=async url=>{const key=String(url),count=(calls.get(key)||0)+1;calls.set(key,count);return new Response(JSON.stringify({status:count===1?"starting":"ok"}),{status:count===1?503:200});};
 await withServer(env,async base=>{
  const response=await fetch(base+"/v1/platform/status");
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.equal(payload.status,"healthy");
  assert.equal(payload.healthyServices,9);
  assert.equal(calls.size,9);
  assert.ok([...calls.values()].every(count=>count===2));
 },"api-gateway",fetchImpl);
});

test("gateway retries cold-start GETs but never retries non-idempotent writes",async()=>{
 const env={TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token",IDENTITY_SERVICE_URL:"https://identity.example.test"};
 let getCalls=0,postCalls=0;
 const fetchImpl=async(_url,init={})=>{
  if(init.method==="POST"){postCalls++;return new Response(JSON.stringify({error:"warming"}),{status:503,headers:{"content-type":"application/json"}});}
  getCalls++;return getCalls===1?new Response(JSON.stringify({error:"warming"}),{status:503}):new Response(JSON.stringify({ok:true}),{status:200,headers:{"content-type":"application/json"}});
 };
 await withServer(env,async base=>{
  const read=await fetch(base+"/v1/identity/me");
  assert.equal(read.status,200);
  assert.deepEqual(await read.json(),{ok:true});
  assert.equal(getCalls,2);
  const write=await fetch(base+"/v1/identity/me",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
  assert.equal(write.status,503);
  assert.equal(postCalls,1);
 },"api-gateway",fetchImpl);
});


test("multi-role community runtime dispatches only allowlisted domain roles",async()=>{
 const anonKey="x."+Buffer.from(JSON.stringify({role:"anon"})).toString("base64url")+".x";
 const env={
  SERVICE_ROLE:"community-runtime",
  SERVICE_ROLES:"social,messaging,notifications,moderation",
  TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token",
  SUPABASE_URL:"https://supabase.example.test",
  SUPABASE_ANON_KEY:anonKey
 };
 const calls=[];
 const fetchImpl=async(url,init={})=>{
  calls.push({url:String(url),init});
  if(String(url).endsWith("/auth/v1/user"))return new Response(JSON.stringify({id:"11111111-1111-4111-8111-111111111111",email:"user@example.test"}),{status:200});
  if(String(url).endsWith("/rest/v1/rpc/is_tikora_account_active"))return new Response("true",{status:200});
  if(String(url).includes("/rest/v1/posts?"))return new Response("[]",{status:200});
  return new Response("{}",{status:200});
 };
 await withServer(env,async base=>{
  const response=await fetch(base+"/v1/feed",{headers:{
   authorization:"Bearer test-user-session",
   "x-tikora-service-token":"test-internal-service-token",
   "x-tikora-domain-role":"social"
  }});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),[]);
  assert.ok(calls.some(call=>call.url.includes("/rest/v1/posts?")));
 }, "community-runtime",fetchImpl);
});

test("multi-role runtime rejects a domain role outside its explicit allowlist",async()=>{
 let authCalls=0;
 const env={
  SERVICE_ROLE:"community-runtime",
  SERVICE_ROLES:"social,messaging,notifications,moderation",
  TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token"
 };
 const fetchImpl=async()=>{authCalls++;return new Response("{}",{status:200});};
 await withServer(env,async base=>{
  const response=await fetch(base+"/v1/dashboard",{headers:{
   "x-tikora-service-token":"test-internal-service-token",
   "x-tikora-domain-role":"admin"
  }});
  assert.equal(response.status,403);
  assert.equal((await response.json()).error,"domain_role_not_allowed");
  assert.equal(authCalls,0);
 }, "community-runtime",fetchImpl);
});

test("gateway overwrites any client-supplied domain role header",async()=>{
 const env={
  TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token",
  SOCIAL_SERVICE_URL:"https://community.example.test"
 };
 let forwardedRole=null,forwardedUrl=null;
 const fetchImpl=async(url,init={})=>{
  forwardedUrl=String(url);
  forwardedRole=init.headers?.["x-tikora-domain-role"];
  return new Response(JSON.stringify({ok:true}),{status:200,headers:{"content-type":"application/json"}});
 };
 await withServer(env,async base=>{
  const response=await fetch(base+"/v1/social/feed",{headers:{"x-tikora-domain-role":"admin"}});
  assert.equal(response.status,200);
  assert.equal(forwardedUrl,"https://community.example.test/v1/feed");
  assert.equal(forwardedRole,"social");
 }, "api-gateway",fetchImpl);
});

test("platform status probes a shared multi-role runtime only once",async()=>{
 const env={TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token"};
 for(const role of ["identity","live","media","commerce","admin"]){
  env[role.toUpperCase()+"_SERVICE_URL"]="https://"+role+".example.test";
 }
 for(const role of ["social","messaging","notifications","moderation"]){
  env[role.toUpperCase()+"_SERVICE_URL"]="https://community.example.test";
 }
 const calls=new Map();
 const fetchImpl=async url=>{
  const key=String(url);calls.set(key,(calls.get(key)||0)+1);
  return new Response(JSON.stringify({status:"ok"}),{status:200});
 };
 await withServer(env,async base=>{
  const response=await fetch(base+"/v1/platform/status");
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.equal(payload.healthyServices,9);
  assert.equal(calls.size,6);
  assert.equal(calls.get("https://community.example.test/health"),1);
 }, "api-gateway",fetchImpl);
});


test("grouped runtime readiness fails closed for malformed or missing role allowlists",async()=>{
 await withServer({
  SERVICE_ROLE:"community-runtime",
  SERVICE_ROLES:"social,,messaging",
  TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token",
  SUPABASE_URL:"https://supabase.example.test",
  SUPABASE_ANON_KEY:"x."+Buffer.from(JSON.stringify({role:"anon"})).toString("base64url")+".x"
 },async base=>{
  const response=await fetch(base+"/ready");
  assert.equal(response.status,503);
  const payload=await response.json();
  assert.equal(payload.status,"not_ready");
  assert.ok(payload.missing.includes("SERVICE_ROLES (valid, unique TIKORA role names)"));
 });
});


test("multi-role capability discovery preserves the existing capabilities array",async()=>{
 await withServer({
  SERVICE_ROLE:"community-runtime",
  SERVICE_ROLES:"social,messaging,notifications,moderation"
 },async base=>{
  const response=await fetch(base+"/v1/capabilities");
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.ok(Array.isArray(payload.capabilities));
  assert.ok(payload.capabilities.includes("public-feed"));
  assert.ok(payload.capabilitiesByRole.social.includes("public-feed"));
  assert.deepEqual(payload.serviceRoles,["social","messaging","notifications","moderation"]);
 }, "community-runtime");
});


test("grouped runtime readiness requires SERVICE_ROLES",async()=>{
 await withServer({
  SERVICE_ROLE:"community-runtime",
  TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token",
  SUPABASE_URL:"https://supabase.example.test",
  SUPABASE_ANON_KEY:"x."+Buffer.from(JSON.stringify({role:"anon"})).toString("base64url")+".x"
 },async base=>{
  const response=await fetch(base+"/ready");
  assert.equal(response.status,503);
  const payload=await response.json();
  assert.ok(payload.missing.includes("SERVICE_ROLES (valid, unique TIKORA role names)"));
 });
});


test("non-domain release runner roles are not forced to configure SERVICE_ROLES",async()=>{
 await withServer({
  SERVICE_ROLE:"backend",
  TIKORA_SHARED_SERVICE_TOKEN:"test-internal-service-token",
  SUPABASE_URL:"https://supabase.example.test",
  SUPABASE_ANON_KEY:"x."+Buffer.from(JSON.stringify({role:"anon"})).toString("base64url")+".x"
 },async base=>{
  const response=await fetch(base+"/ready");
  assert.equal(response.status,200);
  assert.equal((await response.json()).status,"ready");
 }, "backend");
});
