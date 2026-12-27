import test from "node:test";
import assert from "node:assert/strict";
import { createNetworkApiHandler } from "../supabase/functions/tikora-network-api/handler.mjs";

const userId = "123e4567-e89b-42d3-a456-426614174000";
const workspaceId = "223e4567-e89b-42d3-a456-426614174000";
const accessToken = "user-access-token-for-network-api";
const origin = "https://tikora-frontend-v2-tgs5.onrender.com";
const env = new Map([
  ["SUPABASE_URL", "https://wqakxkumflxptmhwktoz.supabase.co"],
  ["SUPABASE_PUBLISHABLE_KEY", "sb_publishable_unit_test"],
]);
function response(body, status=200) {
  return new Response(JSON.stringify(body), {status, headers:{"content-type":"application/json"}});
}
function request(path, method="GET", body) {
  return new Request("https://project.supabase.co/functions/v1/tikora-network-api"+path, {
    method, headers:{
      origin, authorization:"Bearer "+accessToken,
      ...(body === undefined ? {} : {"content-type":"application/json"})
    },
    ...(body === undefined ? {} : {body:JSON.stringify(body)})
  });
}
function fakeFetch(calls, options={}) {
  return async (url, init={}) => {
    const parsed = new URL(url);
    calls.push({url:parsed.toString(),method:init.method,headers:init.headers,body:init.body});
    if (parsed.pathname === "/auth/v1/user") {
      return options.authStatus ? response({message:"auth failure"},options.authStatus) : response({id:userId});
    }
    if (options.restStatus && parsed.pathname.startsWith("/rest/v1/")) {
      return response({code: options.restCode || "XX000"}, options.restStatus);
    }
    if (parsed.pathname.endsWith("/rpc/tikora_network_create_workspace")) {
      return response(workspaceId);
    }
    if (parsed.pathname.endsWith("/tikora_network_workspaces")) {
      return response([{id:workspaceId,name:"Home Network",created_at:"2026-12-27T00:00:00Z"}]);
    }
    if (parsed.pathname.endsWith("/tikora_network_gateways")) return response([]);
    if (parsed.pathname.endsWith("/tikora_network_devices")) return response([]);
    return response({message:"not found"},404);
  };
}

test("validates TIKORA identity before returning the workspace list and forwards caller JWT", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch(calls)});
  const result=await handler(request("/v1/workspaces"));
  assert.equal(result.status,200);
  assert.deepEqual((await result.json()).workspaces,[{id:workspaceId,name:"Home Network",created_at:"2026-12-27T00:00:00Z"}]);
  const apiCall=calls.find(call=>call.url.includes("/rest/v1/tikora_network_workspaces"));
  assert.ok(apiCall);
  assert.equal(apiCall.headers.authorization,"Bearer "+accessToken);
  assert.equal(apiCall.headers.apikey,"sb_publishable_unit_test");
});

test("creates a workspace only through the authenticated owner-creating RPC", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch(calls)});
  const result=await handler(request("/v1/workspaces","POST",{name:"  Home Network  "}));
  assert.equal(result.status,201);
  assert.deepEqual(await result.json(),{workspace:{id:workspaceId,name:"Home Network"}});
  const rpc=calls.find(call=>call.url.endsWith("/rest/v1/rpc/tikora_network_create_workspace"));
  assert.ok(rpc);
  assert.deepEqual(JSON.parse(rpc.body),{p_name:"Home Network"});
  assert.equal(rpc.headers.authorization,"Bearer "+accessToken);
});

test("rejects extra workspace fields and oversized request bodies", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch(calls)});
  const invalid=await handler(request("/v1/workspaces","POST",{name:"Good Name",created_by:userId}));
  assert.equal(invalid.status,400);
  assert.equal(calls.filter(c=>c.url.includes("/rest/v1/")).length,0);
  const tooLarge=new Request("https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces",{
    method:"POST",headers:{origin,authorization:"Bearer "+accessToken,"content-type":"application/json"},
    body:JSON.stringify({name:"x".repeat(3000)})
  });
  const oversized=await handler(tooLarge);
  assert.equal(oversized.status,413);
});

test("workspace role policies remain authoritative for gateway and device inventory reads", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch(calls)});
  const gateways=await handler(request("/v1/workspaces/"+workspaceId+"/gateways"));
  const devices=await handler(request("/v1/workspaces/"+workspaceId+"/devices"));
  assert.equal(gateways.status,200);
  assert.deepEqual(await gateways.json(),{gateways:[]});
  assert.equal(devices.status,200);
  assert.deepEqual(await devices.json(),{devices:[]});
  assert.ok(calls.some(c=>c.url.includes("workspace_id=eq."+workspaceId)));
});

test("rejects invalid workspace identifiers before querying the Data API", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch(calls)});
  const result=await handler(request("/v1/workspaces/not-a-uuid/gateways"));
  assert.equal(result.status,404);
  assert.equal(calls.filter(c=>c.url.includes("/rest/v1/")).length,0);
});

test("rejects untrusted origins, missing authentication and anonymous sessions", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch(calls)});
  const badOrigin=await handler(new Request("https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces",{headers:{origin:"https://evil.example"}}));
  assert.equal(badOrigin.status,403);
  const noAuth=await handler(new Request("https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces",{headers:{origin}}));
  assert.equal(noAuth.status,401);
  const invalid= createNetworkApiHandler({env,fetchImpl:fakeFetch(calls,{authStatus:401})});
  const invalidResult=await invalid(request("/v1/workspaces"));
  assert.equal(invalidResult.status,401);
});

test("duplicate workspace name is reported as a conflict without exposing database errors", async () => {
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch([], {restStatus:409,restCode:"23505"})});
  const result=await handler(request("/v1/workspaces","POST",{name:"Home Network"}));
  assert.equal(result.status,409);
  assert.deepEqual(await result.json(),{error:"workspace_name_conflict"});
});

test("reads the platform publishable key map when a direct key is not injected", async () => {
  const calls=[];
  const keyMapEnv = new Map([
    ["SUPABASE_URL", "https://wqakxkumflxptmhwktoz.supabase.co"],
    ["SUPABASE_PUBLISHABLE_KEYS", JSON.stringify({default:"sb_publishable_from_map"})],
  ]);
  const handler=createNetworkApiHandler({env:keyMapEnv,fetchImpl:fakeFetch(calls)});
  const result=await handler(request("/v1/workspaces"));
  assert.equal(result.status,200);
  assert.equal(calls.find(c=>c.url.includes("/rest/v1/tikora_network_workspaces"))?.headers.apikey,
    "sb_publishable_from_map");
});

test("returns an expired-session response when PostgREST rejects the caller JWT", async () => {
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch([], {restStatus:401})});
  const result=await handler(request("/v1/workspaces"));
  assert.equal(result.status,401);
  assert.deepEqual(await result.json(),{error:"invalid_or_expired_session"});
});
