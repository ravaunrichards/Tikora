"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {makeServer}=require("./server");

async function withServer(env,run){
 const server=makeServer({env:{...process.env,...env,PORT:"0"},role:"api-gateway",serviceName:"tikora-webhook-test"});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{return await run("http://127.0.0.1:"+server.address().port);}
 finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}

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
