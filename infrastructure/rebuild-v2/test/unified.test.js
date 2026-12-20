"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {makeServer,equalSecret,serviceRegistry,ROLES}=require("../src/server");
async function withServer(options,run){const s=makeServer(options);await new Promise(r=>s.listen(0,"127.0.0.1",r));const a=s.address();try{await run("http://127.0.0.1:"+a.port);}finally{await new Promise(r=>s.close(r));}}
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
const domainEnv={TIKORA_SERVICE_TOKEN:"gateway-secret",SUPABASE_URL:"https://supabase.test",SUPABASE_ANON_KEY:"public-key"};
const domainHeaders={"authorization":"Bearer user-jwt","x-tikora-service-token":"gateway-secret","content-type":"application/json"};
test("messaging sends direct messages through caller JWT and RLS",async()=>{
 let seen;
 const fetchImpl=supabaseMock((url,init)=>{seen={url,init};return new Response(JSON.stringify([{id:"message-1"}]),{status:201,headers:{"content-type":"application/json"}});});
 await withServer({role:"messaging",env:domainEnv,fetchImpl},async base=>{
  const r=await fetch(base+"/v1/messages",{method:"POST",headers:domainHeaders,body:JSON.stringify({recipient_id:TEST_PEER,body:"Hello Tikora"})});
  assert.equal(r.status,201);
  assert.match(seen.url,/\/rest\/v1\/dm_messages$/);
  assert.equal(seen.init.headers.authorization,"Bearer user-jwt");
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
