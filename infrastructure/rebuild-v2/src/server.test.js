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
