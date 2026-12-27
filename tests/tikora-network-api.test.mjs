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

test('returns only the current caller membership role through RLS', async () => {
  const calls = [];
  const handler = makeHandler(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify([{ role: 'owner', status: 'active' }]), { status: 200 });
  });
  const response = await handler(makeRequest('/v1/workspaces/' + workspaceId + '/membership'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { membership: { role: 'owner', status: 'active' } });
  assert.equal(calls.length, 2);
  assert.ok(calls[1].url.includes('tikora_network_workspace_members?select=role,status'));
  assert.ok(calls[1].url.includes('workspace_id=eq.' + workspaceId));
  assert.ok(calls[1].url.includes('user_id=eq.' + userId));
  assert.ok(calls[1].url.includes('limit=1'));
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
});

test('lists bounded workspace telemetry through the caller RLS session', async () => {
  const calls = [];
  const gatewayId = '123e4567-e89b-12d3-a456-426614174002';
  const rows = [{
    id: '123e4567-e89b-12d3-a456-426614174003',
    gateway_id: gatewayId,
    captured_at: '2026-12-27T21:00:00Z',
    payload: {
      collectedAt: '2026-12-27T21:00:00Z',
      host: { platform: 'linux', uptimeSeconds: 86400, totalMemoryBytes: 1000, usedMemoryBytes: 500 },
      network: { available: true, interfaces: [{ name: 'eth0', receiveBytesPerSecond: 12 }] },
    },
  }];
  const handler = makeHandler(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify(rows), { status: 200 });
  });
  const response = await handler(makeRequest(
    '/v1/workspaces/' + workspaceId + '/telemetry?limit=10&gateway_id=' + gatewayId,
  ));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).telemetry, rows);
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /tikora_network_telemetry\?select=id,gateway_id,captured_at,payload/);
  assert.ok(calls[1].url.includes('workspace_id=eq.' + workspaceId));
  assert.ok(calls[1].url.includes('gateway_id=eq.' + gatewayId));
  assert.match(calls[1].url, /order=captured_at.desc&limit=10/);
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
  assert.equal(calls[1].init.headers.apikey, 'sb_publishable_test_key');
  assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0');
});

test('rejects invalid telemetry limits and gateway filters before database access', async () => {
  let dataCalls = 0;
  const handler = makeHandler(async url => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    dataCalls += 1;
    throw new Error('Invalid telemetry filters must not reach PostgREST.');
  });
  const invalidLimit = await handler(makeRequest('/v1/workspaces/' + workspaceId + '/telemetry?limit=101'));
  assert.equal(invalidLimit.status, 400);
  assert.deepEqual(await invalidLimit.json(), { error: 'telemetry_limit_invalid' });
  const invalidGateway = await handler(makeRequest('/v1/workspaces/' + workspaceId + '/telemetry?gateway_id=not-a-uuid'));
  assert.equal(invalidGateway.status, 400);
  assert.deepEqual(await invalidGateway.json(), { error: 'invalid_gateway_id' });
  assert.equal(dataCalls, 0);
});

test('revokes a gateway only through the authenticated workspace RPC', async () => {
  const calls = [];
  const gatewayId = '123e4567-e89b-12d3-a456-426614174002';
  const handler = makeHandler(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response('true', { status: 200 });
  });
  const response = await handler(makeRequest('/v1/workspaces/' + workspaceId + '/gateways/' + gatewayId + '/revoke', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason: 'Retired gateway' }),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { gateway_id: gatewayId, revoked: true, already_revoked: false });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://wqakxkumflxptmhwktoz.supabase.co/rest/v1/rpc/tikora_network_revoke_gateway');
  assert.equal(calls[1].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].init.body), {
    p_workspace_id: workspaceId,
    p_gateway_id: gatewayId,
    p_reason: 'Retired gateway',
  });
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
  assert.equal(calls[1].init.headers.apikey, 'sb_publishable_test_key');
  assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0');
});

test('maps revoke authorization failures and rejects malformed payloads before database access', async () => {
  const gatewayId = '123e4567-e89b-12d3-a456-426614174002';
  const deniedHandler = makeHandler(async url => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify({ code: '42501' }), { status: 403 });
  });
  const denied = await deniedHandler(makeRequest('/v1/workspaces/' + workspaceId + '/gateways/' + gatewayId + '/revoke', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason: 'Denied' }),
  }));
  assert.equal(denied.status, 403);
  assert.deepEqual(await denied.json(), { error: 'workspace_gateway_revoke_forbidden' });

  let dataCalls = 0;
  const strictHandler = makeHandler(async url => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    dataCalls += 1;
    throw new Error('Invalid revoke request must not reach PostgREST.');
  });
  const invalidField = await strictHandler(makeRequest('/v1/workspaces/' + workspaceId + '/gateways/' + gatewayId + '/revoke', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ force: true }),
  }));
  assert.equal(invalidField.status, 400);
  assert.deepEqual(await invalidField.json(), { error: 'invalid_gateway_revoke_payload' });
  const invalidReason = await strictHandler(makeRequest('/v1/workspaces/' + workspaceId + '/gateways/' + gatewayId + '/revoke', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason: 'x'.repeat(281) }),
  }));
  assert.equal(invalidReason.status, 400);
  assert.deepEqual(await invalidReason.json(), { error: 'gateway_revoke_reason_too_long' });
  assert.equal(dataCalls, 0);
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



test('creates a short-lived high-entropy gateway pairing code and stores only its hash', async () => {
  const calls = [];
  const handler = makeHandler(async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify('123e4567-e89b-12d3-a456-426614174099'), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });

  const response = await handler(makeRequest('/v1/workspaces/' + workspaceId + '/pairing', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Living Room Gateway' }),
  }));
  assert.equal(response.status, 201);
  const payload = await response.json();
  assert.match(payload.pairing.code, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(payload.pairing.gateway_name, 'Living Room Gateway');
  assert.ok(Date.parse(payload.pairing.expires_at) > Date.now());
  assert.ok(Date.parse(payload.pairing.expires_at) < Date.now() + 6 * 60 * 1000);

  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://wqakxkumflxptmhwktoz.supabase.co/rest/v1/rpc/tikora_network_create_pairing_session');
  const rpcBody = JSON.parse(calls[1].init.body);
  assert.equal(rpcBody.p_workspace_id, workspaceId);
  assert.notEqual(rpcBody.p_code_hash, payload.pairing.code);
  assert.match(rpcBody.p_code_hash, /^[a-f0-9]{64}$/);
  assert.equal(calls[1].init.headers.authorization, 'Bearer user-session-token');
  assert.equal(calls[1].init.headers.apikey, 'sb_publishable_test_key');
});

test('gateway pairing rejects workspace role denial and oversized request bodies', async () => {
  const deniedHandler = makeHandler(async url => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    return new Response(JSON.stringify({ code: '42501' }), { status: 403 });
  });
  const denied = await deniedHandler(makeRequest('/v1/workspaces/' + workspaceId + '/pairing', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Denied Gateway' }),
  }));
  assert.equal(denied.status, 403);
  assert.deepEqual(await denied.json(), { error: 'workspace_gateway_pairing_forbidden' });

  const oversizedHandler = makeHandler(async url => {
    if (String(url).endsWith('/auth/v1/user')) return authResponse();
    throw new Error('Oversized requests must be rejected before a database call.');
  });
  const oversized = await oversizedHandler(makeRequest('/v1/workspaces/' + workspaceId + '/pairing', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'x'.repeat(3000) }),
  }));
  assert.equal(oversized.status, 413);
  assert.deepEqual(await oversized.json(), { error: 'request_too_large' });
});
