const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://tikora-frontend-v2-tgs5.onrender.com",
  "https://tikora-network.onrender.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

const MAX_PAIRING_BODY_BYTES = 8 * 1024;
const MAX_GATEWAY_BODY_BYTES = 64 * 1024;
const CLOCK_SKEW_SECONDS = 300;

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
    headers["access-control-allow-methods"] = "POST, OPTIONS";
    headers["access-control-allow-headers"] = "Content-Type, X-Tikora-Gateway-Id, X-Tikora-Timestamp, X-Tikora-Nonce, X-Tikora-Signature";
    headers["access-control-max-age"] = "600";
  }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

function resolveSecretKey(env) {
  const direct = env.get("SUPABASE_SECRET_KEY") || env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  const keySet = env.get("SUPABASE_SECRET_KEYS");
  if (keySet) {
    try {
      const parsed = JSON.parse(keySet);
      if (typeof parsed.default === "string") return parsed.default;
    } catch {
      // Missing/invalid server secret is reported as configuration unavailable.
    }
  }
  return null;
}

function isUuid(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function decodeBase64(value, urlSafe = false) {
  if (typeof value !== "string" || value.length < 1 || value.length > 4096) return null;
  const normalized = urlSafe
    ? value.replace(/-/g, "+").replace(/_/g, "/")
    : value;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) return null;
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function sha256Hex(bytesOrText) {
  const input = typeof bytesOrText === "string"
    ? new TextEncoder().encode(bytesOrText)
    : bytesOrText;
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function readBody(request, maxBytes) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { ok: false, error: "request_too_large" };
  }
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, error: "invalid_json" };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "invalid_json_object" };
  }
  return { ok: true, value, raw };
}

function serviceHeaders(secretKey, body) {
  const headers = {
    apikey: secretKey,
    accept: "application/json",
  };
  // Legacy service_role keys are JWTs. Modern sb_secret keys are opaque and
  // must be sent only on apikey, never as an Authorization Bearer token.
  if (!secretKey.startsWith("sb_secret_")) {
    headers.authorization = "Bearer " + secretKey;
  }
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    headers.prefer = "return=representation";
  }
  return headers;
}

async function serviceRequest({ fetchImpl, supabaseUrl, secretKey, path, method = "GET", body }) {
  let response;
  try {
    response = await fetchImpl(new URL("/rest/v1/" + path, supabaseUrl), {
      method,
      headers: serviceHeaders(secretKey, body),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { ok: false, status: 503, data: null };
  }
  const text = await response.text();
  if (!text) return { ok: response.ok, status: response.status, data: null };
  try {
    return { ok: response.ok, status: response.status, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 502, data: null };
  }
}

async function verifyEd25519(publicKeyBytes, signatureBytes, message) {
  try {
    const key = await crypto.subtle.importKey(
      "spki",
      publicKeyBytes,
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      signatureBytes,
      new TextEncoder().encode(message),
    );
  } catch {
    return false;
  }
}

function firstRow(value) {
  if (Array.isArray(value)) return value[0] ?? null;
  return value && typeof value === "object" ? value : null;
}

export function createNetworkGatewayHandler({
  env,
  fetchImpl = fetch,
  allowedOrigins = DEFAULT_ALLOWED_ORIGINS,
  now = () => Math.floor(Date.now() / 1000),
}) {
  return async function handle(request) {
    const origin = request.headers.get("origin");
    if (origin && !allowedOrigins.has(origin)) {
      return json(403, { error: "origin_not_allowed" }, null, allowedOrigins);
    }
    if (request.method === "OPTIONS") {
      return json(204, {}, origin, allowedOrigins);
    }
    if (request.method !== "POST") {
      return json(405, { error: "method_not_allowed" }, origin, allowedOrigins);
    }

    const supabaseUrl = env.get("SUPABASE_URL");
    const secretKey = resolveSecretKey(env);
    if (!supabaseUrl || !secretKey) {
      return json(503, { error: "gateway_service_not_configured" }, origin, allowedOrigins);
    }

    const pathname = new URL(request.url).pathname;
    const basePrefix = "/functions/v1/tikora-network-gateway";
    const shortPrefix = "/tikora-network-gateway";
    const route = pathname.startsWith(basePrefix)
      ? pathname.slice(basePrefix.length) || "/"
      : pathname.startsWith(shortPrefix)
        ? pathname.slice(shortPrefix.length) || "/"
        : pathname;

    if (route === "/v1/pairing/claim") {
      const contentType = request.headers.get("content-type") || "";
      if (!contentType.toLowerCase().startsWith("application/json")) {
        return json(415, { error: "application_json_required" }, origin, allowedOrigins);
      }
      const parsed = await readBody(request, MAX_PAIRING_BODY_BYTES);
      if (!parsed.ok) {
        return json(parsed.error === "request_too_large" ? 413 : 400, { error: parsed.error }, origin, allowedOrigins);
      }
      const { code, public_key: publicKey } = parsed.value;
      if (Object.keys(parsed.value).some(key => !["code", "public_key"].includes(key)) ||
          typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code) ||
          typeof publicKey !== "string" || publicKey.length > 2048) {
        return json(400, { error: "invalid_pairing_claim" }, origin, allowedOrigins);
      }
      const publicKeyBytes = decodeBase64(publicKey);
      if (!publicKeyBytes || publicKeyBytes.byteLength < 40 || publicKeyBytes.byteLength > 512) {
        return json(400, { error: "invalid_gateway_public_key" }, origin, allowedOrigins);
      }
      const codeHash = await sha256Hex(code);
      const fingerprint = await sha256Hex(publicKeyBytes);
      const challengeBytes = crypto.getRandomValues(new Uint8Array(32));
      const challenge = base64Url(challengeBytes);
      const challengeHash = await sha256Hex(challenge);
      const claimed = await serviceRequest({
        fetchImpl,
        supabaseUrl,
        secretKey,
        path: "rpc/tikora_network_claim_pairing_session",
        method: "POST",
        body: {
          p_code_hash: codeHash,
          p_public_key: publicKey,
          p_public_key_fingerprint: fingerprint,
          p_challenge_hash: challengeHash,
        },
      });
      const session = firstRow(claimed.data);
      if (!claimed.ok || !session || !isUuid(session.pairing_id) || !isUuid(session.workspace_id)) {
        const status = claimed.status === 42501 || claimed.status === 400 ? 401 : 503;
        return json(status, { error: status === 401 ? "pairing_code_invalid_or_expired" : "gateway_pairing_unavailable" }, origin, allowedOrigins);
      }
      return json(200, {
        pairing_id: session.pairing_id,
        challenge,
        expires_at: session.expires_at,
      }, origin, allowedOrigins);
    }

    if (route === "/v1/pairing/complete") {
      const contentType = request.headers.get("content-type") || "";
      if (!contentType.toLowerCase().startsWith("application/json")) {
        return json(415, { error: "application_json_required" }, origin, allowedOrigins);
      }
      const parsed = await readBody(request, MAX_PAIRING_BODY_BYTES);
      if (!parsed.ok) {
        return json(parsed.error === "request_too_large" ? 413 : 400, { error: parsed.error }, origin, allowedOrigins);
      }
      const payload = parsed.value;
      const allowedFields = [
        "pairing_id", "challenge", "signature", "gateway_name",
        "agent_version", "operating_system", "capabilities",
      ];
      if (Object.keys(payload).some(key => !allowedFields.includes(key)) ||
          !isUuid(payload.pairing_id) ||
          typeof payload.challenge !== "string" ||
          typeof payload.signature !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(payload.challenge) ||
          !/^[A-Za-z0-9_-]{86}$/.test(payload.signature) ||
          (payload.gateway_name !== undefined && typeof payload.gateway_name !== "string") ||
          (payload.agent_version !== undefined && typeof payload.agent_version !== "string") ||
          (payload.operating_system !== undefined && typeof payload.operating_system !== "string") ||
          !payload.capabilities || typeof payload.capabilities !== "object" || Array.isArray(payload.capabilities) ||
          payload.capabilities.writeAccess !== false ||
          !Array.isArray(payload.capabilities.operations) || payload.capabilities.operations.length !== 0) {
        return json(400, { error: "invalid_pairing_completion" }, origin, allowedOrigins);
      }
      const challengeBytes = decodeBase64(payload.challenge, true);
      const signatureBytes = decodeBase64(payload.signature, true);
      if (!challengeBytes || challengeBytes.byteLength !== 32 || !signatureBytes || signatureBytes.byteLength !== 64) {
        return json(400, { error: "invalid_pairing_signature" }, origin, allowedOrigins);
      }
      const sessionResult = await serviceRequest({
        fetchImpl,
        supabaseUrl,
        secretKey,
        path: "tikora_network_pairing_sessions?select=id,workspace_id,public_key,public_key_fingerprint,challenge_hash,expires_at,claimed_at,completed_at&id=eq." + payload.pairing_id,
      });
      const session = firstRow(sessionResult.data);
      if (!sessionResult.ok || !session ||
          session.completed_at !== null ||
          !session.claimed_at ||
          !Number.isFinite(Date.parse(session.expires_at)) ||
          Date.parse(session.expires_at) <= Date.now() ||
          session.challenge_hash !== await sha256Hex(payload.challenge)) {
        return json(401, { error: "pairing_session_invalid_or_expired" }, origin, allowedOrigins);
      }
      const publicKeyBytes = decodeBase64(session.public_key);
      const signatureMessage = "TIKORA_NETWORK_PAIRING_V1\n" + payload.pairing_id + "\n" + payload.challenge;
      if (!publicKeyBytes ||
          await sha256Hex(publicKeyBytes) !== session.public_key_fingerprint ||
          !await verifyEd25519(publicKeyBytes, signatureBytes, signatureMessage)) {
        return json(401, { error: "gateway_proof_of_possession_failed" }, origin, allowedOrigins);
      }
      const completed = await serviceRequest({
        fetchImpl,
        supabaseUrl,
        secretKey,
        path: "rpc/tikora_network_complete_pairing_session",
        method: "POST",
        body: {
          p_pairing_id: payload.pairing_id,
          p_challenge_hash: session.challenge_hash,
          p_public_key_fingerprint: session.public_key_fingerprint,
          p_gateway_name: payload.gateway_name ?? null,
          p_agent_version: payload.agent_version ?? null,
          p_operating_system: payload.operating_system ?? null,
          p_capabilities: payload.capabilities,
        },
      });
      const gatewayId = typeof completed.data === "string" ? completed.data : firstRow(completed.data)?.tikora_network_complete_pairing_session;
      if (!completed.ok || !isUuid(gatewayId)) {
        return json(409, { error: "gateway_pairing_completion_failed" }, origin, allowedOrigins);
      }
      return json(201, { gateway_id: gatewayId, status: "active" }, origin, allowedOrigins);
    }

    const telemetryRoute = route === "/v1/gateway/heartbeat" || route === "/v1/gateway/telemetry";
    if (telemetryRoute) {
      const rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).byteLength > MAX_GATEWAY_BODY_BYTES) {
        return json(413, { error: "request_too_large" }, origin, allowedOrigins);
      }
      let payload = {};
      if (route === "/v1/gateway/telemetry") {
        try { payload = JSON.parse(rawBody); } catch {
          return json(400, { error: "invalid_json" }, origin, allowedOrigins);
        }
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
          return json(400, { error: "invalid_telemetry_payload" }, origin, allowedOrigins);
        }
      } else if (rawBody.trim() !== "") {
        return json(400, { error: "heartbeat_body_must_be_empty" }, origin, allowedOrigins);
      }

      const gatewayId = request.headers.get("x-tikora-gateway-id") || "";
      const timestamp = request.headers.get("x-tikora-timestamp") || "";
      const nonce = request.headers.get("x-tikora-nonce") || "";
      const signature = request.headers.get("x-tikora-signature") || "";
      const timestampSeconds = Number(timestamp);
      if (!isUuid(gatewayId) || !isUuid(nonce) || !Number.isInteger(timestampSeconds) ||
          Math.abs(now() - timestampSeconds) > CLOCK_SKEW_SECONDS ||
          !/^[A-Za-z0-9_-]{86}$/.test(signature)) {
        return json(401, { error: "gateway_authentication_required" }, origin, allowedOrigins);
      }

      const gatewayResult = await serviceRequest({
        fetchImpl,
        supabaseUrl,
        secretKey,
        path: "tikora_network_gateways?select=id,workspace_id,public_key,public_key_fingerprint,status&id=eq." + gatewayId,
      });
      const gateway = firstRow(gatewayResult.data);
      const signatureBytes = decodeBase64(signature, true);
      const publicKeyBytes = gateway ? decodeBase64(gateway.public_key) : null;
      if (!gatewayResult.ok || !gateway || gateway.status !== "active" ||
          !publicKeyBytes || !signatureBytes || signatureBytes.byteLength !== 64 ||
          await sha256Hex(publicKeyBytes) !== gateway.public_key_fingerprint) {
        return json(401, { error: "gateway_not_authorized" }, origin, allowedOrigins);
      }

      const bodyHash = await sha256Hex(rawBody);
      const signatureMessage = [
        "TIKORA_NETWORK_GATEWAY_V1",
        "POST",
        route,
        timestamp,
        nonce,
        bodyHash,
      ].join("\n");
      if (!await verifyEd25519(publicKeyBytes, signatureBytes, signatureMessage)) {
        return json(401, { error: "gateway_signature_invalid" }, origin, allowedOrigins);
      }

      const nonceResult = await serviceRequest({
        fetchImpl,
        supabaseUrl,
        secretKey,
        path: "rpc/tikora_network_register_gateway_nonce",
        method: "POST",
        body: { p_gateway_id: gatewayId, p_nonce: nonce },
      });
      if (!nonceResult.ok) {
        const nonceErrorCode = nonceResult.data?.code;
        const replayed = nonceResult.status === 409 || nonceErrorCode === "23505";
        return json(replayed ? 409 : 401,
          { error: replayed ? "gateway_request_replayed" : "gateway_authentication_failed" },
          origin, allowedOrigins);
      }

      if (route === "/v1/gateway/heartbeat") {
        return json(200, { gateway_id: gatewayId, status: "active", received_at: new Date().toISOString() }, origin, allowedOrigins);
      }

      const permittedTelemetryKeys = new Set(["collectedAt", "host", "network", "interfaces"]);
      if (Object.keys(payload).some(key => !permittedTelemetryKeys.has(key)) ||
          (payload.interfaces !== undefined && (!Array.isArray(payload.interfaces) || payload.interfaces.length > 64)) ||
          (payload.host !== undefined && (!payload.host || typeof payload.host !== "object" || Array.isArray(payload.host))) ||
          (payload.network !== undefined && (!payload.network || typeof payload.network !== "object" || Array.isArray(payload.network)))) {
        return json(400, { error: "unsupported_telemetry_shape" }, origin, allowedOrigins);
      }
      const capturedAt = typeof payload.collectedAt === "string" && Number.isFinite(Date.parse(payload.collectedAt))
        ? payload.collectedAt
        : new Date().toISOString();
      const inserted = await serviceRequest({
        fetchImpl,
        supabaseUrl,
        secretKey,
        path: "tikora_network_telemetry",
        method: "POST",
        body: {
          workspace_id: gateway.workspace_id,
          gateway_id: gatewayId,
          captured_at: capturedAt,
          payload,
        },
      });
      if (!inserted.ok) {
        return json(503, { error: "gateway_telemetry_storage_failed" }, origin, allowedOrigins);
      }
      return json(202, { gateway_id: gatewayId, status: "telemetry_recorded" }, origin, allowedOrigins);
    }

    return json(404, { error: "route_not_found" }, origin, allowedOrigins);
  };
}
