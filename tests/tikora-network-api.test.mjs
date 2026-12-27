import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetworkApiHandler } from '../supabase/functions/tikora-network-api/handler.mjs';

const origin = 'https://tikora-frontend-v2-tgs5.onrender.com';
const userId = '123e4567-e89b-12d3-a456-426614174000';
const workspaceId = '123e4567-e89b-12d3-a456-426614174001';
const env = new Map([
  ['SUPABASE_URL', 'https://wqakxkumflxptmhwktoz.supabase.co'],
  ['SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test_key'],
]);

function authResponse() {
  return new Response(JSON.stringify({ id: userId }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function makeRequest(path, init = {}) {
  return new Request('https://project.supabase.co/functions/v1/tikora-network-api' + path, {
    ...init,
    headers: {
      origin,
      authorization: 'Bearer user-session-token',
      ...(init.headers || {}),
    },
  });
}

function makeHandler(fetchImpl) {
  return createNetworkApiHandler({ env: { get: key => env.get(key) }, fetchImpl });
}

test('lists only workspaces visible through the authenticated Supabase RLS session', async () => {
  const calls = [];
  const handler = makeHandler(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify([{ id: workspaceId, name: 'Home Network', created_at: '2026-12-27T20:00:00Z' }]), { status: 200 });
  });
  const response = await handler(makeRequest('/v1/workspaces'));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).workspaces.map(row => row.name), ['Home Network']);
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /\/rest\/v1\/tikora_network_workspaces\?select=id,name,created_at/);
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
  assert.equal(calls[1].init.headers.apikey, 'sb_publishable_test_key');
  assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0');
});

test('creates a workspace only through the narrowly scoped authenticated RPC', async () => {
  const calls = [];
  const handler = makeHandler(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify(workspaceId), { status: 200 });
  });
  const response = await handler(makeRequest('/v1/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Home Network' }),
  }));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { workspace: { id: workspaceId, name: 'Home Network' } });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://wqakxkumflxptmhwktoz.supabase.co/rest/v1/rpc/tikora_network_create_workspace');
  assert.equal(calls[1].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].init.body), { p_name: 'Home Network' });
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
});

test('rejects malformed, oversized and unsupported workspace creation payloads', async () => {
  let databaseCalls = 0;
  const handler = makeHandler(async (url) => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    databaseCalls += 1;
    return new Response('null', { status: 200 });
  });
  const wrongType = await handler(makeRequest('/v1/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: 'name=Home',
  }));
  assert.equal(wrongType.status, 415);
  const invalidName = await handler(makeRequest('/v1/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'x' }),
  }));
  assert.equal(invalidName.status, 400);
  assert.deepEqual(await invalidName.json(), { error: 'workspace_name_invalid' });
  const extraFields = await handler(makeRequest('/v1/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Home Network', created_by: userId }),
  }));
  assert.equal(extraFields.status, 400);
  assert.equal(databaseCalls, 0);
});

test('maps duplicate workspace names to a stable conflict response', async () => {
  const handler = makeHandler(async url => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify({ code: '23505' }), { status: 409 });
  });
  const response = await handler(makeRequest('/v1/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Home Network' }),
  }));
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: 'workspace_name_conflict' });
});

test('lists gateway metadata only through the workspace-scoped RLS query', async () => {
  const calls = [];
  const handler = makeHandler(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify([{ id: workspaceId, name: 'Home Gateway', status: 'pending' }]), { status: 200 });
  });
  const response = await handler(makeRequest('/v1/workspaces/' + workspaceId + '/gateways'));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).gateways.map(row => row.name), ['Home Gateway']);
  assert.match(calls[1].url, /tikora_network_gateways\?select=/);
  assert.match(calls[1].url, new RegExp('workspace_id=eq\\.' + workspaceId));
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
});

test('rejects unsupported writes and non-allowlisted browser origins', async () => {
  const handler = makeHandler(async () => authResponse());
  const patch = await handler(makeRequest('/v1/workspaces', { method: 'PATCH' }));
  assert.equal(patch.status, 405);
  const badOrigin = await handler(new Request('https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces', {
    headers: { origin: 'https://attacker.example', authorization: 'Bearer token' },
  }));
  assert.equal(badOrigin.status, 403);
  assert.deepEqual(await badOrigin.json(), { error: 'origin_not_allowed' });
});

test('workspace API preflight advertises only its required methods and headers', async () => {
  const handler = makeHandler(async () => authResponse());
  const response = await handler(new Request('https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces', {
    method: 'OPTIONS',
    headers: { origin },
  }));
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-methods'), 'GET, POST, OPTIONS');
  assert.equal(response.headers.get('access-control-allow-headers'), 'Authorization, apikey, Content-Type');
});


test("creates a short-lived high-entropy gateway pairing code and stores only its hash", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:async (url,init={}) => {
    const parsed=new URL(url);
    calls.push({url:parsed.toString(),method:init.method,headers:init.headers,body:init.body});
    if (parsed.pathname === "/auth/v1/user") return response({id:userId});
    if (parsed.pathname.endsWith("/rpc/tikora_network_create_pairing_session")) return response("323e4567-e89b-42d3-a456-426614174000");
    return response({message:"not found"},404);
  }});
  const result=await handler(request("/v1/workspaces/"+workspaceId+"/pairing","POST",{name:"Living Room Gateway"}));
  assert.equal(result.status,201);
  const payload=await result.json();
  assert.match(payload.pairing.code,/^[A-Za-z0-9_-]{43}$/);
  assert.equal(payload.pairing.gateway_name,"Living Room Gateway");
  assert.ok(Date.parse(payload.pairing.expires_at)>Date.now());
  assert.ok(Date.parse(payload.pairing.expires_at)<Date.now()+6*60*1000);
  const rpc=calls.find(call=>call.url.endsWith("/rpc/tikora_network_create_pairing_session"));
  assert.ok(rpc);
  const rpcBody=JSON.parse(rpc.body);
  assert.equal(rpcBody.p_workspace_id,workspaceId);
  assert.notEqual(rpcBody.p_code_hash,payload.pairing.code);
  assert.match(rpcBody.p_code_hash,/^[a-f0-9]{64}$/);
  assert.equal(rpc.headers.authorization,"Bearer "+accessToken);
});

test("gateway pairing request rejects workspace role denial and oversized payloads", async () => {
  const denied=createNetworkApiHandler({env,fetchImpl:fakeFetch([],{restStatus:403})});
  const deniedResult=await denied(request("/v1/workspaces/"+workspaceId+"/pairing","POST",{}));
  assert.equal(deniedResult.status,403);
  assert.deepEqual(await deniedResult.json(),{error:"workspace_gateway_pairing_forbidden"});
  const tooLarge=new Request("https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces/"+workspaceId+"/pairing",{
    method:"POST",
    headers:{origin,authorization:"Bearer "+accessToken,"content-type":"application/json"},
    body:JSON.stringify({name:"x".repeat(3000)})
  });
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch([])});
  const oversized=await handler(tooLarge);
  assert.equal(oversized.status,413);
});


test("creates a one-time gateway pairing code and stores only its SHA-256 hash", async () => {
  const calls=[];
  const handler=createNetworkApiHandler({env,fetchImpl:async (url,init={}) => {
    const parsed=new URL(url);
    calls.push({url:parsed.toString(),method:init.method,headers:init.headers,body:init.body});
    if (parsed.pathname === "/auth/v1/user") return response({id:userId});
    if (parsed.pathname.endsWith("/rpc/tikora_network_create_pairing_session")) {
      return response("323e4567-e89b-42d3-a456-426614174000");
    }
    return response({message:"not found"},404);
  }});
  const result=await handler(request("/v1/workspaces/"+workspaceId+"/pairing","POST",{name:"Living Room Gateway"}));
  assert.equal(result.status,201);
  const payload=await result.json();
  assert.match(payload.pairing.code,/^[A-Za-z0-9_-]{43}$/);
  assert.equal(payload.pairing.gateway_name,"Living Room Gateway");
  assert.ok(Date.parse(payload.pairing.expires_at)>Date.now());
  assert.ok(Date.parse(payload.pairing.expires_at)<Date.now()+6*60*1000);
  const rpc=calls.find(call=>call.url.endsWith("/rpc/tikora_network_create_pairing_session"));
  assert.ok(rpc);
  const rpcBody=JSON.parse(rpc.body);
  assert.equal(rpcBody.p_workspace_id,workspaceId);
  assert.notEqual(rpcBody.p_code_hash,payload.pairing.code);
  assert.match(rpcBody.p_code_hash,/^[a-f0-9]{64}$/);
  assert.equal(rpc.headers.authorization,"Bearer "+accessToken);
});

test("gateway pairing request rejects workspace role denial and oversized payloads", async () => {
  const denied=createNetworkApiHandler({env,fetchImpl:fakeFetch([],{restStatus:403})});
  const deniedResult=await denied(request("/v1/workspaces/"+workspaceId+"/pairing","POST",{}));
  assert.equal(deniedResult.status,403);
  assert.deepEqual(await deniedResult.json(),{error:"workspace_gateway_pairing_forbidden"});
  const tooLarge=new Request("https://project.supabase.co/functions/v1/tikora-network-api/v1/workspaces/"+workspaceId+"/pairing",{
    method:"POST",
    headers:{origin,authorization:"Bearer "+accessToken,"content-type":"application/json"},
    body:JSON.stringify({name:"x".repeat(3000)})
  });
  const handler=createNetworkApiHandler({env,fetchImpl:fakeFetch([])});
  const oversized=await handler(tooLarge);
  assert.equal(oversized.status,413);
});
