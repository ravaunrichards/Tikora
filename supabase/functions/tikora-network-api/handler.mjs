const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://tikora-frontend-v2-tgs5.onrender.com",
  "https://tikora-network.onrender.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function json(status, body, origin, allowedOrigins) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "vary": "Origin",
  };
  if (origin && allowedOrigins.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-methods"] = "GET, POST, OPTIONS";
    headers["access-control-allow-headers"] = "Authorization, apikey, Content-Type";
    headers["access-control-max-age"] = "600";
  }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

function resolveApiKey(env) {
  const direct = env.get("SUPABASE_PUBLISHABLE_KEY") || env.get("SUPABASE_ANON_KEY");
  if (direct) return direct;
  const keySet = env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keySet) {
    try {
      const parsed = JSON.parse(keySet);
      if (typeof parsed.default === "string") return parsed.default;
    } catch {
      // Invalid platform key configuration is handled as a missing key.
    }
  }
  return null;
}

function isUuid(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function base64Url(bytes) {
  let binary = "";
  for (const value of bytes) binary += String.fromCharCode(value);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function callUserDataApi({ fetchImpl, supabaseUrl, apiKey, accessToken, path, method = "GET", body }) {
  let response;
  try {
    response = await fetchImpl(new URL("/rest/v1/" + path, supabaseUrl), {
      method,
      headers: {
        apikey: apiKey,
        authorization: `Bearer ${accessToken}`,
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json", prefer: "return=representation" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { ok: false, status: 503, data: null };
  }
  return { ok: response.ok, status: response.status, data: await readJson(response) };
}

export function createNetworkApiHandler({
  env,
  fetchImpl = fetch,
  allowedOrigins = DEFAULT_ALLOWED_ORIGINS,
}) {
  return async function handle(request) {
    const origin = request.headers.get("origin");
    if (origin && !allowedOrigins.has(origin)) {
      return json(403, { error: "origin_not_allowed" }, null, allowedOrigins);
    }

    if (request.method === "OPTIONS") {
      return json(204, {}, origin, allowedOrigins);
    }
    if (request.method !== "GET" && request.method !== "POST") {
      return json(405, { error: "method_not_allowed" }, origin, allowedOrigins);
    }

    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) {
      return json(401, { error: "authentication_required" }, origin, allowedOrigins);
    }

    const supabaseUrl = env.get("SUPABASE_URL");
    const apiKey = resolveApiKey(env);
    if (!supabaseUrl || !apiKey) {
      return json(503, { error: "auth_provider_not_configured" }, origin, allowedOrigins);
    }

    let verifiedUser;
    try {
      const authResponse = await fetchImpl(new URL("/auth/v1/user", supabaseUrl), {
        method: "GET",
        headers: {
          apikey: apiKey,
          authorization: `Bearer ${match[1]}`,
          accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (authResponse.status === 401 || authResponse.status === 403) {
        return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
      }
      if (!authResponse.ok) {
        return json(503, { error: "auth_provider_unavailable" }, origin, allowedOrigins);
      }
      verifiedUser = await authResponse.json();
    } catch {
      return json(503, { error: "auth_provider_unavailable" }, origin, allowedOrigins);
    }

    if (!verifiedUser || !isUuid(verifiedUser.id)) {
      return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
    }

    const url = new URL(request.url);
    const functionPrefix = "/functions/v1/tikora-network-api";
    const shortPrefix = "/tikora-network-api";
    const pathname = url.pathname.startsWith(functionPrefix)
      ? url.pathname.slice(functionPrefix.length) || "/"
      : url.pathname.startsWith(shortPrefix)
        ? url.pathname.slice(shortPrefix.length) || "/"
        : url.pathname;

    if (pathname === "/health" || pathname === "/v1/status") {
      return json(200, {
        status: "ok",
        service: "tikora-network-api",
        apiVersion: "v1",
        mode: "authenticated-workspace-read",
      }, origin, allowedOrigins);
    }

    if (pathname === "/v1/me" && request.method === "GET") {
      return json(200, {
        authenticated: true,
        user: { id: verifiedUser.id },
      }, origin, allowedOrigins);
    }

    if (pathname === "/v1/workspaces" && request.method === "GET") {
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "tikora_network_workspaces?select=id,name,created_at&order=created_at.asc",
      });
      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_workspace_list_unavailable" }, origin, allowedOrigins);
      }
      return json(200, { workspaces: Array.isArray(result.data) ? result.data : [] }, origin, allowedOrigins);
    }

    if (pathname === "/v1/workspaces" && request.method === "POST") {
      const contentType = request.headers.get("content-type") || "";
      if (!contentType.toLowerCase().startsWith("application/json")) {
        return json(415, { error: "application_json_required" }, origin, allowedOrigins);
      }
      const contentLength = Number(request.headers.get("content-length") || 0);
      if (contentLength > 2048) {
        return json(413, { error: "request_too_large" }, origin, allowedOrigins);
      }
      let payload;
      try {
        const raw = await request.text();
        if (new TextEncoder().encode(raw).byteLength > 2048) {
          return json(413, { error: "request_too_large" }, origin, allowedOrigins);
        }
        payload = JSON.parse(raw);
      } catch {
        return json(400, { error: "invalid_json" }, origin, allowedOrigins);
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          Object.keys(payload).some(key => key !== "name") ||
          typeof payload.name !== "string") {
        return json(400, { error: "invalid_workspace_payload" }, origin, allowedOrigins);
      }
      const name = payload.name.trim();
      if (name.length < 3 || name.length > 80) {
        return json(400, { error: "workspace_name_invalid" }, origin, allowedOrigins);
      }
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "rpc/tikora_network_create_workspace",
        method: "POST",
        body: { p_name: name },
      });
      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        if (result.status === 409) {
          return json(409, { error: "workspace_name_conflict" }, origin, allowedOrigins);
        }
        if (result.status === 400) {
          return json(400, { error: "workspace_name_invalid" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_workspace_create_unavailable" }, origin, allowedOrigins);
      }
      const workspaceId = typeof result.data === "string" ? result.data : result.data?.id;
      if (!isUuid(workspaceId)) {
        return json(503, { error: "network_workspace_create_unverified" }, origin, allowedOrigins);
      }
      return json(201, {
        workspace: { id: workspaceId, name },
      }, origin, allowedOrigins);
    }

    const pairingMatch = pathname.match(/^\/v1\/workspaces\/([0-9a-f-]{36})\/pairing$/i);
    if (pairingMatch && request.method === "POST") {
      if (!isUuid(pairingMatch[1])) {
        return json(400, { error: "invalid_workspace_id" }, origin, allowedOrigins);
      }
      const contentType = request.headers.get("content-type") || "";
      if (!contentType.toLowerCase().startsWith("application/json")) {
        return json(415, { error: "application_json_required" }, origin, allowedOrigins);
      }
      let payload;
      try {
        const raw = await request.text();
        if (new TextEncoder().encode(raw).byteLength > 2048) {
          return json(413, { error: "request_too_large" }, origin, allowedOrigins);
        }
        payload = JSON.parse(raw);
      } catch {
        return json(400, { error: "invalid_json" }, origin, allowedOrigins);
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          Object.keys(payload).some(key => key !== "name") ||
          (payload.name !== undefined && typeof payload.name !== "string")) {
        return json(400, { error: "invalid_pairing_payload" }, origin, allowedOrigins);
      }
      const name = typeof payload.name === "string" ? payload.name.trim() : "";
      if (name.length > 100) {
        return json(400, { error: "gateway_name_invalid" }, origin, allowedOrigins);
      }
      const codeBytes = crypto.getRandomValues(new Uint8Array(32));
      const code = base64Url(codeBytes);
      const codeHash = await sha256Hex(code);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "rpc/tikora_network_create_pairing_session",
        method: "POST",
        body: {
          p_workspace_id: pairingMatch[1],
          p_code_hash: codeHash,
          p_expires_at: expiresAt,
        },
      });
      if (!result.ok) {
        if (result.status === 401) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        if (result.status === 403) {
          return json(403, { error: "workspace_gateway_pairing_forbidden" }, origin, allowedOrigins);
        }
        if (result.status === 400) {
          return json(400, { error: "pairing_request_invalid" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_pairing_unavailable" }, origin, allowedOrigins);
      }
      const pairingId = typeof result.data === "string" ? result.data : result.data?.id;
      if (!isUuid(pairingId)) {
        return json(503, { error: "network_pairing_unverified" }, origin, allowedOrigins);
      }
      return json(201, {
        pairing: {
          id: pairingId,
          code,
          expires_at: expiresAt,
          gateway_name: name || null,
        },
      }, origin, allowedOrigins);
    }

    const membershipMatch = pathname.match(/^\/v1\/workspaces\/([0-9a-f-]{36})\/membership$/i);
    if (membershipMatch && request.method === "GET") {
      const workspaceId = membershipMatch[1];
      if (!isUuid(workspaceId)) {
        return json(400, { error: "invalid_workspace_id" }, origin, allowedOrigins);
      }
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "tikora_network_workspace_members?select=role,status&workspace_id=eq." +
          workspaceId + "&user_id=eq." + verifiedUser.id + "&limit=1",
      });
      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_workspace_membership_unavailable" }, origin, allowedOrigins);
      }
      const membership = Array.isArray(result.data) ? result.data[0] : null;
      return json(200, {
        membership: membership
          ? { role: membership.role, status: membership.status }
          : null,
      }, origin, allowedOrigins);
    }

    const gatewaysMatch = pathname.match(/^\/v1\/workspaces\/([0-9a-f-]{36})\/gateways$/i);
    if (gatewaysMatch && request.method === "GET") {
      if (!isUuid(gatewaysMatch[1])) {
        return json(400, { error: "invalid_workspace_id" }, origin, allowedOrigins);
      }
      const workspaceId = gatewaysMatch[1];
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "tikora_network_gateways?select=id,name,status,operating_system,agent_version,capabilities,paired_at,last_seen_at,created_at&workspace_id=eq." + workspaceId + "&order=created_at.desc",
      });
      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_gateway_list_unavailable" }, origin, allowedOrigins);
      }
      return json(200, { gateways: Array.isArray(result.data) ? result.data : [] }, origin, allowedOrigins);
    }

    const gatewayRevokeMatch = pathname.match(/^\/v1\/workspaces\/([0-9a-f-]{36})\/gateways\/([0-9a-f-]{36})\/revoke$/i);
    if (gatewayRevokeMatch && request.method === "POST") {
      const workspaceId = gatewayRevokeMatch[1];
      const gatewayId = gatewayRevokeMatch[2];
      if (!isUuid(workspaceId) || !isUuid(gatewayId)) {
        return json(400, { error: "invalid_workspace_or_gateway_id" }, origin, allowedOrigins);
      }
      const contentType = request.headers.get("content-type") || "";
      if (!contentType.toLowerCase().startsWith("application/json")) {
        return json(415, { error: "application_json_required" }, origin, allowedOrigins);
      }
      let payload;
      try {
        const raw = await request.text();
        if (new TextEncoder().encode(raw).byteLength > 1024) {
          return json(413, { error: "request_too_large" }, origin, allowedOrigins);
        }
        payload = JSON.parse(raw);
      } catch {
        return json(400, { error: "invalid_json" }, origin, allowedOrigins);
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          Object.keys(payload).some(key => key !== "reason") ||
          (payload.reason !== undefined && payload.reason !== null && typeof payload.reason !== "string")) {
        return json(400, { error: "invalid_gateway_revoke_payload" }, origin, allowedOrigins);
      }
      const reason = typeof payload.reason === "string" ? payload.reason.trim() : "";
      if (reason.length > 280) {
        return json(400, { error: "gateway_revoke_reason_too_long" }, origin, allowedOrigins);
      }
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "rpc/tikora_network_revoke_gateway",
        method: "POST",
        body: {
          p_workspace_id: workspaceId,
          p_gateway_id: gatewayId,
          p_reason: reason || null,
        },
      });
      if (!result.ok) {
        if (result.status === 401) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        if (result.status === 403) {
          return json(403, { error: "workspace_gateway_revoke_forbidden" }, origin, allowedOrigins);
        }
        if (result.status === 404) {
          return json(404, { error: "gateway_not_found" }, origin, allowedOrigins);
        }
        if (result.status === 400) {
          return json(400, { error: "gateway_revoke_request_invalid" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_gateway_revoke_unavailable" }, origin, allowedOrigins);
      }
      const newlyRevoked = result.data === true;
      return json(200, {
        gateway_id: gatewayId,
        revoked: newlyRevoked,
        already_revoked: !newlyRevoked,
      }, origin, allowedOrigins);
    }

    const telemetryMatch = pathname.match(/^\/v1\/workspaces\/([0-9a-f-]{36})\/telemetry$/i);
    if (telemetryMatch && request.method === "GET") {
      if (!isUuid(telemetryMatch[1])) {
        return json(400, { error: "invalid_workspace_id" }, origin, allowedOrigins);
      }
      const limitValue = url.searchParams.get("limit");
      const limit = limitValue === null ? 20 : Number(limitValue);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return json(400, { error: "telemetry_limit_invalid" }, origin, allowedOrigins);
      }
      const gatewayId = url.searchParams.get("gateway_id");
      if (gatewayId !== null && !isUuid(gatewayId)) {
        return json(400, { error: "invalid_gateway_id" }, origin, allowedOrigins);
      }
      const query = [
        "select=id,gateway_id,captured_at,payload",
        "workspace_id=eq." + telemetryMatch[1],
        ...(gatewayId ? ["gateway_id=eq." + gatewayId] : []),
        "order=captured_at.desc",
        "limit=" + limit,
      ].join("&");
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "tikora_network_telemetry?" + query,
      });
      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_telemetry_list_unavailable" }, origin, allowedOrigins);
      }
      return json(200, { telemetry: Array.isArray(result.data) ? result.data : [] }, origin, allowedOrigins);
    }

    const devicesMatch = pathname.match(/^\/v1\/workspaces\/([0-9a-f-]{36})\/devices$/i);
    if (devicesMatch && request.method === "GET") {
      if (!isUuid(devicesMatch[1])) {
        return json(400, { error: "invalid_workspace_id" }, origin, allowedOrigins);
      }
      const workspaceId = devicesMatch[1];
      const result = await callUserDataApi({
        fetchImpl,
        supabaseUrl,
        apiKey,
        accessToken: match[1],
        path: "tikora_network_devices?select=id,gateway_id,name,hostname,mac_address,ipv4,ipv6,connection_type,is_online,first_seen_at,last_seen_at&workspace_id=eq." + workspaceId + "&order=last_seen_at.desc.nullslast",
      });
      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
        }
        return json(503, { error: "network_device_list_unavailable" }, origin, allowedOrigins);
      }
      return json(200, { devices: Array.isArray(result.data) ? result.data : [] }, origin, allowedOrigins);
    }

    return json(404, { error: "route_not_found" }, origin, allowedOrigins);
  };
}
