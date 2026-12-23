"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {makeServer,equalSecret,serviceRegistry,ROLES,isPublicSupabaseApiKey,resolvePublicSupabaseApiKey}=require("../src/server");
async function withServer(options,run){const s=makeServer(options);await new Promise(r=>s.listen(0,"127.0.0.1",r));const a=s.address();try{await run("http://127.0.0.1:"+a.port);}finally{await new Promise(r=>s.close(r));}}
test("public Supabase key resolver accepts configured publishable aliases and rejects secret keys",()=>{assert.equal(resolvePublicSupabaseApiKey({TIKORA_SHARED_SUPABASE_CLIENT_KEY:"sb_secret_not_for_clients",SUPABASE_PUBLISHABLE_API_KEY:"sb_publishable_test-key"}),"sb_publishable_test-key");assert.equal(resolvePublicSupabaseApiKey({SUPABASE_PUBLIC_ANON_API_KEY:"sb_publishable_legacy-alias"}),"sb_publishable_legacy-alias");assert.equal(resolvePublicSupabaseApiKey({SUPABASE_SECRET_API_KEY:"sb_secret_server-only"}),"");});
test("public Supabase key resolver accepts only legacy anon JWTs, never service-role JWTs",()=>{const anon="eyJhbGciOiJub25lIn0."+Buffer.from(JSON.stringify({role:"anon"})).toString("base64url")+".signature";const service="eyJhbGciOiJub25lIn0."+Buffer.from(JSON.stringify({role:"service_role"})).toString("base64url")+".signature";assert.equal(isPublicSupabaseApiKey(anon),true);assert.equal(isPublicSupabaseApiKey(service),false);assert.equal(resolvePublicSupabaseApiKey({SUPABASE_ANON_KEY:anon}),anon);});
test("constant-time service secret comparison",()=>{assert.equal(equalSecret("same","same"),true);assert.equal(equalSecret("bad","same"),false);assert.equal(equalSecret("","same"),false);});
test("registry includes nine downstream roles",()=>{const env=Object.fromEntries(ROLES.map(r=>[r.toUpperCase()+"_SERVICE_URL","https://"+r+".example/"]));const x=serviceRegistry(env);assert.equal(Object.keys(x).length,9);assert.equal(x.identity,"https://identity.example");});
test("health endpoint is public",async()=>withServer({role:"identity",serviceName:"identity-test",env:{}},async base=>{const r=await fetch(base+"/health");assert.equal(r.status,200);assert.equal((await r.json()).role,"identity");}));
test("domain route rejects calls without gateway secret",async()=>withServer({role:"social",env:{TIKORA_SERVICE_TOKEN:"secret"}},async base=>{const r=await fetch(base+"/v1/feed");assert.equal(r.status,401);assert.equal((await r.json()).error,"trusted_gateway_required");}));
test("gateway rejects unknown service routes",async()=>withServer({role:"api-gateway",env:{TIKORA_SERVICE_TOKEN:"secret"}},async base=>{const r=await fetch(base+"/v1/unknown/x");assert.equal(r.status,404);}));
test("gateway forwards user JWT and injects trusted service secret",async()=>{let seen;const fake=async(url,init)=>{seen={url,init};return new Response('{"ok":true}',{status:200,headers:{"content-type":"application/json"}});};await withServer({role:"api-gateway",env:{TIKORA_SHARED_SERVICE_TOKEN:"shared-secret",IDENTITY_SERVICE_URL:"https://identity.internal"},fetchImpl:fake},async base=>{const r=await fetch(base+"/v1/identity/me?q=1",{headers:{authorization:"Bearer user-jwt"}});assert.deepEqual(await r.json(),{ok:true});assert.equal(seen.url,"https://identity.internal/v1/me?q=1");assert.equal(seen.init.headers["x-tikora-service-token"],"shared-secret");assert.equal(seen.init.headers.authorization,"Bearer user-jwt");});});
test("gateway readiness fails closed when downstream services are missing",async()=>withServer({role:"api-gateway",env:{TIKORA_SERVICE_TOKEN:"secret"}},async base=>{const r=await fetch(base+"/ready");assert.equal(r.status,503);assert.equal((await r.json()).missingServices.length,9);}));

test("legacy per-service token remains a migration fallback",async()=>withServer({role:"api-gateway",env:{TIKORA_SERVICE_TOKEN:"legacy-secret"}},async base=>{const r=await fetch(base+"/v1/unknown/x");assert.equal(r.status,404);}));

const TEST_USER="11111111-1111-4111-8111-111111111111";
const TEST_PEER="22222222-2222-4222-8222-222222222222";
function supabaseMock(onRest){
 return async(url,init={})=>{
  if(String(url).endsWith("/auth/v1/user"))return new Response(JSON.stringify({id:TEST_USER,email:"user@example.test"}),{status:200,headers:{"content-type":"application/json"}});
  if(String(url).endsWith("/rpc/is_tikora_account_active"))return new Response("true",{status:200,headers:{"content-type":"application/json"}});
  return onRest(String(url),init)||new Response("[]",{status:200,headers:{"content-type":"application/json"}});
 };
}
const domainEnv={TIKORA_SERVICE_TOKEN:"gateway-secret",SUPABASE_URL:"https://supabase.test",SUPABASE_PUBLIC_ANON_API_KEY:"sb_publishable_test-key"};
const domainHeaders={"authorization":"Bearer user-jwt","x-tikora-service-token":"gateway-secret","content-type":"application/json"};
test("messaging sends direct messages through caller JWT and RLS",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{seen={url,init};return new Response(JSON.stringify([{id:"message-1"}]),{status:201,headers:{"content-type":"application/json"}});});
 await withServer({role:"messaging",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/messages",{method:"POST",headers:domainHeaders,body:JSON.stringify({recipient_id:TEST_PEER,body:"Hello Tikora"})});
  assert.equal(r.status,201);
  assert.match(seen.url,/\/rest\/v1\/dm_messages$/);
  assert.equal(seen.init.headers.authorization,"Bearer user-jwt");
  assert.equal(seen.init.headers.apikey,"sb_publishable_test-key");
  assert.deepEqual(JSON.parse(seen.init.body),{sender_id:TEST_USER,recipient_id:TEST_PEER,body:"Hello Tikora",media_path:null});
 });
});
test("messaging builds conversation summaries from RLS-filtered messages",async()=>{
 const fetchImpl=supabaseMock((url)=>String(url).includes("/rest/v1/profiles?")
  ? new Response(JSON.stringify([{id:TEST_PEER,username:"peer_creator",display_name:"Peer Creator"}]),{status:200,headers:{"content-type":"application/json"}})
  : new Response(JSON.stringify([
    {id:"m1",sender_id:TEST_PEER,recipient_id:TEST_USER,body:"Latest",created_at:"2026-12-20T10:00:00Z",read_at:null},
    {id:"m0",sender_id:TEST_USER,recipient_id:TEST_PEER,body:"Earlier",created_at:"2026-12-20T09:00:00Z",read_at:"2026-12-20T09:01:00Z"}
  ]),{status:200,headers:{"content-type":"application/json"}}));
 await withServer({role:"messaging",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/conversations",{headers:domainHeaders});
  const data=await r.json();assert.equal(r.status,200);assert.equal(data.conversations.length,1);
  assert.equal(data.conversations[0].peer_id,TEST_PEER);assert.equal(data.conversations[0].unread_count,1);assert.equal(data.conversations[0].peer_profile.username,"peer_creator");
 });
});
test("messaging reads saved per-conversation preferences under RLS",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{seen={url,init};return new Response(JSON.stringify([{peer_id:TEST_PEER,muted_messages:true,muted_calls:false,pinned:true,bubble_style:"rounded",alert_tone:"chime"}]),{status:200,headers:{"content-type":"application/json"}});});
 await withServer({role:"messaging",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/inbox/preferences?peer_id="+TEST_PEER,{headers:domainHeaders});
  const rows=await r.json();assert.equal(r.status,200);assert.equal(rows[0].muted_messages,true);assert.equal(rows[0].pinned,true);
  assert.match(seen.url,/tikora_inbox_preferences/);assert.match(seen.url,/user_id=eq\./);assert.equal(seen.init.headers.authorization,"Bearer user-jwt");
 });
});
test("moderation submits reports through the existing guarded RPC",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{seen={url,init};return new Response('"report-id"',{status:200,headers:{"content-type":"application/json"}});});
 await withServer({role:"moderation",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/reports",{method:"POST",headers:domainHeaders,body:JSON.stringify({reported_user_id:TEST_PEER,reason:"Harassment or bullying",details:"Repeated abusive messages"})});
  assert.equal(r.status,200);assert.match(seen.url,/rpc\/submit_tikora_user_report$/);
  assert.equal(seen.init.headers.authorization,"Bearer user-jwt");
  assert.equal(JSON.parse(seen.init.body).p_reported_user_id,TEST_PEER);
 });
});
test("admin moderation routes delegate authorization to existing admin RPCs",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{seen={url,init};return new Response("[]",{status:200,headers:{"content-type":"application/json"}});});
 await withServer({role:"admin",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/reports",{headers:domainHeaders});
  assert.equal(r.status,200);assert.match(seen.url,/rpc\/admin_list_reports$/);
  assert.equal(seen.init.headers.authorization,"Bearer user-jwt");
 });
});
test("messaging rejects invalid recipients before calling Supabase",async()=>{
 let restCalls=0;
 const fetchImpl=supabaseMock(()=>{restCalls++;return new Response("[]",{status:200});});
 await withServer({role:"messaging",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/messages",{method:"POST",headers:domainHeaders,body:JSON.stringify({recipient_id:"not-a-uuid",body:"Hello"})});
  assert.equal(r.status,400);assert.equal(restCalls,0);
 });
});

test("inactive accounts are denied before domain data access",async()=>{
 let dataCalls=0;
 const fetchImpl=async(url,init={})=>{
  if(String(url).endsWith("/auth/v1/user"))return new Response(JSON.stringify({id:TEST_USER}),{status:200});
  if(String(url).endsWith("/rpc/is_tikora_account_active"))return new Response("false",{status:200});
  dataCalls++;return new Response("[]",{status:200});
 };
 await withServer({role:"messaging",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/conversations",{headers:domainHeaders});
  assert.equal(r.status,403);assert.equal((await r.json()).error,"This Tikora account is not active");
  assert.equal(dataCalls,0);
 });
});


const crypto = require("node:crypto");
const mediaEnv={...domainEnv,EPIDEMIC_SOUND_API_KEY:"epidemic-test-secret"};
test("media music search keeps the provider key server-side and sends a stable anonymised user id",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{
  seen={url,init};
  return new Response(JSON.stringify({tracks:[{id:"track-123",title:"Test Track"}]}),{status:200,headers:{"content-type":"application/json"}});
 });
 await withServer({role:"media",env:mediaEnv,fetchImpl},async base=>{
  const response=await fetch(base+"/v1/music/search?term=cinematic%20ambient&limit=10",{headers:domainHeaders});
  const payload=await response.json();
  assert.equal(response.status,200);assert.equal(payload.tracks[0].id,"track-123");
  assert.match(seen.url,/api\.epidemicsound\.com\/v0\/tracks\/search/);
  assert.equal(seen.init.headers.authorization,"Bearer epidemic-test-secret");
  assert.equal(seen.init.headers["x-partner-user-id"],crypto.createHash("sha256").update(TEST_USER).digest("hex"));
 });
});
test("media licensed track download proxies audio bytes without exposing the provider key",async()=>{
 const audioBytes=Buffer.from("ID3-tikora-test-audio");
 let downloadCalls=0;
 const fetchImpl=supabaseMock((url,init)=>{
  if(String(url).includes("/download?")){downloadCalls++;return new Response(JSON.stringify({url:"https://cdn.example.test/track.mp3"}),{status:200,headers:{"content-type":"application/json"}});}
  if(String(url)==="https://cdn.example.test/track.mp3")return new Response(audioBytes,{status:200,headers:{"content-type":"audio/mpeg"}});
  return new Response("{}",{status:404});
 });
 await withServer({role:"media",env:mediaEnv,fetchImpl},async base=>{
  const response=await fetch(base+"/v1/music/tracks/track-123/download?quality=high",{headers:domainHeaders});
  assert.equal(response.status,200);assert.equal(response.headers.get("content-type"),"audio/mpeg");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),audioBytes);assert.equal(downloadCalls,1);
 });
});
test("media reports licensed music exports with the platform and anonymised user identity",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{
  seen={url,init};
  return new Response(null,{status:204});
 });
 await withServer({role:"media",env:mediaEnv,fetchImpl},async base=>{
  const response=await fetch(base+"/v1/music/usage",{method:"POST",headers:domainHeaders,body:JSON.stringify({trackIds:["track-123"],platform:"OTHER"})});
  const payload=await response.json();
  assert.equal(response.status,200);assert.equal(payload.reported,true);
  assert.match(seen.url,/api\.epidemicsound\.com\/v0\/usage$/);
  assert.equal(seen.init.headers.authorization,"Bearer epidemic-test-secret");
  assert.equal(seen.init.headers["x-partner-user-id"],crypto.createHash("sha256").update(TEST_USER).digest("hex"));
  assert.deepEqual(JSON.parse(seen.init.body),{eventType:"EXPORTED",platform:"OTHER",trackIds:["track-123"]});
 });
});
test("media music endpoints fail closed when the provider key is missing",async()=>{
 await withServer({role:"media",env:domainEnv,fetchImpl:supabaseMock(()=>new Response("[]",{status:200}))},async base=>{
  const response=await fetch(base+"/v1/music/search?term=ambient",{headers:domainHeaders});
  assert.equal(response.status,503);
  assert.equal((await response.json()).error,"licensed_music_provider_not_configured");
 });
});

test("gateway preserves binary licensed music downloads byte-for-byte",async()=>{
 const audio=Buffer.from([0x49,0x44,0x33,0x00,0xff,0x10,0x80]);
 const env={TIKORA_SERVICE_TOKEN:"gateway-secret",MEDIA_SERVICE_URL:"https://media.example"};
 const fetchImpl=async()=>new Response(audio,{status:200,headers:{"content-type":"audio/mpeg"}});
 await withServer({role:"api-gateway",env,fetchImpl},async base=>{
  const response=await fetch(base+"/v1/media/music/tracks/track-123/download",{headers:{"authorization":"Bearer user-jwt"}});
  assert.equal(response.status,200);assert.equal(response.headers.get("content-type"),"audio/mpeg");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),audio);
 });
});

test("gateway proxies MeetWave actions with the caller JWT and MeetWave publishable key",async()=>{
 let seen;
 const env={TIKORA_SERVICE_TOKEN:"gateway-secret",MEETWAVE_API_URL:"https://meetwave-project.supabase.co/functions/v1/meetwave-api",MEETWAVE_SUPABASE_PUBLISHABLE_KEY:"meetwave-public-key"};
 const fetchImpl=async(url,init)=>{seen={url,init};return new Response('{"ok":true}',{status:200,headers:{"content-type":"application/json"}});};
 await withServer({role:"api-gateway",env,fetchImpl},async base=>{
  const response=await fetch(base+"/v1/meetwave",{method:"POST",headers:{authorization:"Bearer tikora-user-jwt","content-type":"application/json","idempotency-key":"request-123"},body:JSON.stringify({action:"list_meetings"})});
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});
  assert.equal(seen.url,env.MEETWAVE_API_URL);
  assert.equal(seen.init.headers.apikey,env.MEETWAVE_SUPABASE_PUBLISHABLE_KEY);
  assert.equal(seen.init.headers.authorization,"Bearer tikora-user-jwt");
  assert.equal(seen.init.headers["idempotency-key"],"request-123");
  assert.deepEqual(JSON.parse(seen.init.body),{action:"list_meetings"});
 });
});
test("gateway MeetWave proxy fails closed when its public API configuration is missing",async()=>{
 await withServer({role:"api-gateway",env:{TIKORA_SERVICE_TOKEN:"gateway-secret"}},async base=>{
  const response=await fetch(base+"/v1/meetwave",{method:"POST",headers:{authorization:"Bearer user-jwt","content-type":"application/json"},body:"{}"});
  assert.equal(response.status,503);assert.equal((await response.json()).error,"meetwave_gateway_not_configured");
 });
});
