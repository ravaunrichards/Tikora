const encoder = new TextEncoder();
const MAX_BODY_BYTES = 262144;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_PROTOCOLS = new Set(["onvif", "rtsp", "vendor_api", "dvr_channel", "usb", "mobile", "unknown"]);
const CAMERA_STATES = new Set(["discovered", "online", "offline", "degraded", "disabled", "retired"]);
const SENSOR_KINDS = new Set(["motion", "photocell", "door", "window", "glass_break", "beam", "smoke", "carbon_monoxide", "temperature", "humidity", "water_leak", "vibration", "panic", "relay", "other"]);
const SENSOR_TRANSPORTS = new Set(["dry_contact", "gpio", "rs485", "modbus", "mqtt", "zigbee_gateway", "zwave_gateway", "matter_gateway", "vendor_api", "unknown"]);
const SENSOR_STATES = new Set(["online", "offline", "triggered", "fault", "disabled"]);

function json(status, value, origin, allowedOrigin) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
  });
  if (origin && allowedOrigin) {
    headers.set("access-control-allow-origin", allowedOrigin === "*" ? "*" : origin);
    if (allowedOrigin !== "*") headers.set("vary", "Origin");
    headers.set("access-control-allow-headers", "authorization, apikey, content-type, x-client-info, x-tikora-vision-gateway-id, x-tikora-vision-timestamp, x-tikora-vision-nonce, x-tikora-vision-signature");
    headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
    headers.set("access-control-max-age", "600");
  }
  return new Response(status === 204 ? null : JSON.stringify(value), { status, headers });
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
    const binary = atob(padded);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", value instanceof Uint8Array ? value : encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeString(value, min, max) {
  return typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
}

function safeObject(value, maxBytes = 8192) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    && encoder.encode(JSON.stringify(value)).byteLength <= maxBytes;
}

function firstRow(value) {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

function allowedOrigins(env) {
  const configured = String(env.get("TIKORA_VISION_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const fallback = [env.get("TIKORA_PUBLIC_APP_URL"), env.get("TIKORA_FRONTEND_URL"), env.get("SITE_URL")]
    .filter((x) => typeof x === "string" && x.trim())
    .map((x) => String(x).trim());
  return new Set([...(configured.length || fallback.length ? [...configured, ...fallback] : ["*"])].map((value) => {
    try { return new URL(value).origin; } catch { return ""; }
  }).filter(Boolean));
}

export function createVisionGatewayHandler({ env, fetchImpl = fetch, now = () => Date.now() }) {
  const supabaseUrl = String(env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  const serviceKey = String(env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const publishableKey = String(env.get("SUPABASE_PUBLISHABLE_KEY") ?? env.get("SUPABASE_ANON_KEY") ?? "");
  const origins = allowedOrigins(env);

  function originDecision(request) {
    const origin = request.headers.get("origin");
    if (!origin) return { ok: true, origin: null, allowedOrigin: false };
    let normalized;
    try { normalized = new URL(origin).origin; } catch { return { ok: false, origin, allowedOrigin: false }; }
    return { ok: origins.has("*") || origins.has(normalized), origin: normalized, allowedOrigin: origins.has("*") ? "*" : origins.has(normalized) };
  }

  async function serviceRequest(path, method = "GET", body, prefer) {
    if (!supabaseUrl || !serviceKey) throw new Error("vision_service_configuration_missing");
    const headers = new Headers({
      apikey: serviceKey,
      authorization: "Bearer " + serviceKey,
    });
    if (body !== undefined) headers.set("content-type", "application/json");
    if (prefer) headers.set("prefer", prefer);
    const response = await fetchImpl(supabaseUrl + "/rest/v1/" + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let value = null;
    try { value = text ? JSON.parse(text) : null; } catch { value = null; }
    return { ok: response.ok, status: response.status, data: value };
  }

  async function rpc(name, body) {
    const result = await serviceRequest("rpc/" + name, "POST", body);
    if (!result.ok) throw new Error("vision_database_" + name + "_failed");
    return result.data;
  }

  async function readJson(request) {
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { ok: false, status: 413 };
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > MAX_BODY_BYTES) return { ok: false, status: 413 };
    try {
      const data = JSON.parse(new TextDecoder().decode(bytes));
      return data && typeof data === "object" && !Array.isArray(data)
        ? { ok: true, data, text: new TextDecoder().decode(bytes) }
        : { ok: false, status: 400 };
    } catch {
      return { ok: false, status: 400 };
    }
  }

  async function requireUser(request) {
    const authorization = request.headers.get("authorization") ?? "";
    if (!authorization.startsWith("Bearer ") || !publishableKey) return null;
    const response = await fetchImpl(supabaseUrl + "/auth/v1/user", {
      method: "GET",
      headers: {
        apikey: publishableKey,
        authorization,
      },
    });
    if (!response.ok) return null;
    const user = await response.json().catch(() => null);
    return user && typeof user.id === "string" && UUID_PATTERN.test(user.id) ? user : null;
  }

  async function requireWorkspaceAdmin(workspaceId, userId) {
    const query = "tikora_network_workspace_members?select=role,status&workspace_id=eq." +
      encodeURIComponent(workspaceId) + "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.active";
    const result = await serviceRequest(query);
    const row = firstRow(result.data);
    return result.ok && row && row.status === "active" && ["owner", "admin"].includes(row.role);
  }

  async function createPairingSession(request, workspaceId, origin, allowedOrigin) {
    if (!UUID_PATTERN.test(workspaceId)) return json(400, { error: "invalid_workspace_id" }, origin, allowedOrigin);
    const user = await requireUser(request);
    if (!user) return json(401, { error: "authentication_required" }, origin, allowedOrigin);
    if (!await requireWorkspaceAdmin(workspaceId, user.id)) {
      return json(403, { error: "workspace_owner_or_admin_required" }, origin, allowedOrigin);
    }
    const payload = await readJson(request);
    if (!payload.ok) return json(payload.status, { error: "invalid_json_body" }, origin, allowedOrigin);
    const requestedName = payload.data.name;
    if (requestedName !== undefined && !safeString(requestedName, 1, 100)) {
      return json(400, { error: "invalid_gateway_name" }, origin, allowedOrigin);
    }
    const code = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const expiresAt = new Date(now() + 5 * 60 * 1000).toISOString();
    const inserted = await serviceRequest("tikora_vision_gateway_pairing_sessions", "POST", {
      workspace_id: workspaceId,
      created_by: user.id,
      code_hash: await sha256Hex(code),
      expires_at: expiresAt,
    }, "return=representation");
    const row = firstRow(inserted.data);
    if (!inserted.ok || !row?.id) return json(503, { error: "pairing_session_unavailable" }, origin, allowedOrigin);
    return json(201, {
      pairing_id: row.id,
      pairing_code: code,
      expires_at: expiresAt,
      expires_in_seconds: 300,
      gateway_name: requestedName?.trim() || "TIKORA Vision Gateway",
      instructions: "Enter this one-time code in the Vision gateway agent. The code is shown only once and expires in five minutes.",
    }, origin, allowedOrigin);
  }

  async function claimPairing(request, origin, allowedOrigin) {
    const payload = await readJson(request);
    if (!payload.ok) return json(payload.status, { error: "invalid_json_body" }, origin, allowedOrigin);
    const body = payload.data;
    const allowedFields = ["code", "name", "public_key", "operating_system", "agent_version", "capabilities"];
    if (Object.keys(body).some((key) => !allowedFields.includes(key))
      || !safeString(body.code, 43, 43)
      || !safeString(body.name, 1, 100)
      || !safeString(body.public_key, 43, 43)) {
      return json(400, { error: "invalid_pairing_claim" }, origin, allowedOrigin);
    }
    const publicKeyBytes = decodeBase64Url(body.public_key);
    const codeBytes = decodeBase64Url(body.code);
    if (!publicKeyBytes || publicKeyBytes.byteLength !== 32 || !codeBytes || codeBytes.byteLength !== 32) {
      return json(400, { error: "invalid_pairing_material" }, origin, allowedOrigin);
    }
    if (body.capabilities !== undefined && !safeObject(body.capabilities)) {
      return json(400, { error: "invalid_gateway_capabilities" }, origin, allowedOrigin);
    }
    if (body.operating_system !== undefined && !safeString(body.operating_system, 1, 100)) {
      return json(400, { error: "invalid_operating_system" }, origin, allowedOrigin);
    }
    if (body.agent_version !== undefined && !safeString(body.agent_version, 1, 80)) {
      return json(400, { error: "invalid_agent_version" }, origin, allowedOrigin);
    }
    const challenge = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    let claimed;
    try {
      claimed = firstRow(await rpc("tikora_vision_claim_gateway_pairing", {
        p_code_hash: await sha256Hex(body.code),
        p_public_key: body.public_key,
        p_public_key_fingerprint: await sha256Hex(publicKeyBytes),
        p_challenge_hash: await sha256Hex(challenge),
        p_name: body.name.trim(),
        p_operating_system: body.operating_system ?? null,
        p_agent_version: body.agent_version ?? null,
        p_capabilities: body.capabilities ?? {},
      }));
    } catch {
      return json(401, { error: "pairing_code_invalid_expired_or_already_claimed" }, origin, allowedOrigin);
    }
    if (!claimed?.pairing_id || !claimed?.gateway_id) {
      return json(503, { error: "gateway_pairing_unavailable" }, origin, allowedOrigin);
    }
    return json(200, {
      pairing_id: claimed.pairing_id,
      gateway_id: claimed.gateway_id,
      challenge,
      expires_at: claimed.expires_at,
      signature_payload: claimed.pairing_id + "\n" + challenge,
    }, origin, allowedOrigin);
  }

  async function completePairing(request, origin, allowedOrigin) {
    const payload = await readJson(request);
    if (!payload.ok) return json(payload.status, { error: "invalid_json_body" }, origin, allowedOrigin);
    const body = payload.data;
    if (Object.keys(body).some((key) => !["pairing_id", "challenge", "signature"].includes(key))
      || typeof body.pairing_id !== "string" || !UUID_PATTERN.test(body.pairing_id)
      || !safeString(body.challenge, 43, 43) || !safeString(body.signature, 86, 86)) {
      return json(400, { error: "invalid_pairing_completion" }, origin, allowedOrigin);
    }
    const result = await serviceRequest(
      "tikora_vision_gateway_pairing_sessions?select=id,workspace_id,public_key,challenge_hash,gateway_id,expires_at,claimed_at,completed_at&id=eq." +
      encodeURIComponent(body.pairing_id),
    );
    const session = firstRow(result.data);
    if (!result.ok || !session || !session.claimed_at || session.completed_at
      || !session.gateway_id || Date.parse(session.expires_at) <= now()
      || session.challenge_hash !== await sha256Hex(body.challenge)) {
      return json(401, { error: "pairing_session_invalid_or_expired" }, origin, allowedOrigin);
    }
    const publicKeyBytes = decodeBase64Url(session.public_key);
    const challengeBytes = decodeBase64Url(body.challenge);
    const signatureBytes = decodeBase64Url(body.signature);
    if (!publicKeyBytes || publicKeyBytes.byteLength !== 32
      || !challengeBytes || challengeBytes.byteLength !== 32
      || !signatureBytes || signatureBytes.byteLength !== 64) {
      return json(401, { error: "invalid_pairing_signature" }, origin, allowedOrigin);
    }
    try {
      const key = await crypto.subtle.importKey("raw", publicKeyBytes, { name: "Ed25519" }, false, ["verify"]);
      const message = encoder.encode(body.pairing_id + "\n" + body.challenge);
      const verified = await crypto.subtle.verify({ name: "Ed25519" }, key, signatureBytes, message);
      if (!verified) return json(401, { error: "invalid_pairing_signature" }, origin, allowedOrigin);
    } catch {
      return json(503, { error: "ed25519_verification_unavailable" }, origin, allowedOrigin);
    }
    try {
      await rpc("tikora_vision_complete_gateway_pairing", { p_pairing_id: body.pairing_id });
    } catch {
      return json(401, { error: "pairing_session_invalid_or_expired" }, origin, allowedOrigin);
    }
    return json(200, { status: "paired", gateway_id: session.gateway_id }, origin, allowedOrigin);
  }

  async function verifySignedGateway(request, bodyText) {
    const gatewayId = request.headers.get("x-tikora-vision-gateway-id") ?? "";
    const timestamp = request.headers.get("x-tikora-vision-timestamp") ?? "";
    const nonce = request.headers.get("x-tikora-vision-nonce") ?? "";
    const signatureText = request.headers.get("x-tikora-vision-signature") ?? "";
    if (!UUID_PATTERN.test(gatewayId) || !/^\d{13}$/.test(timestamp) || !UUID_PATTERN.test(nonce)
      || !/^[A-Za-z0-9_-]{86}$/.test(signatureText)) return null;
    const timestampMs = Number(timestamp);
    if (!Number.isSafeInteger(timestampMs) || Math.abs(now() - timestampMs) > 5 * 60 * 1000) return null;
    const result = await serviceRequest(
      "tikora_vision_gateways?select=id,workspace_id,public_key,status&id=eq." +
      encodeURIComponent(gatewayId) + "&status=eq.active",
    );
    const gateway = firstRow(result.data);
    if (!result.ok || !gateway || gateway.status !== "active") return null;
    const publicKeyBytes = decodeBase64Url(gateway.public_key);
    const signatureBytes = decodeBase64Url(signatureText);
    if (!publicKeyBytes || publicKeyBytes.byteLength !== 32 || !signatureBytes || signatureBytes.byteLength !== 64) return null;
    const bodyHash = await sha256Hex(bodyText);
    const canonical = [
      request.method.toUpperCase(),
      new URL(request.url).pathname,
      timestamp,
      nonce,
      bodyHash,
    ].join("\n");
    try {
      const key = await crypto.subtle.importKey("raw", publicKeyBytes, { name: "Ed25519" }, false, ["verify"]);
      const valid = await crypto.subtle.verify({ name: "Ed25519" }, key, signatureBytes, encoder.encode(canonical));
      if (!valid) return null;
    } catch {
      return null;
    }
    try {
      await rpc("tikora_vision_register_gateway_nonce", { p_gateway_id: gatewayId, p_nonce: nonce });
    } catch {
      return null;
    }
    return gateway;
  }

  async function gatewayHeartbeat(request, origin, allowedOrigin) {
    const payload = await readJson(request);
    if (!payload.ok || Object.keys(payload.data).length !== 0) {
      return json(400, { error: "invalid_heartbeat" }, origin, allowedOrigin);
    }
    const gateway = await verifySignedGateway(request, payload.text);
    if (!gateway) return json(401, { error: "gateway_signature_invalid_or_replayed" }, origin, allowedOrigin);
    const updated = await serviceRequest("tikora_vision_gateways?id=eq." + encodeURIComponent(gateway.id), "PATCH", {
      status: "active",
      last_seen_at: new Date(now()).toISOString(),
      updated_at: new Date(now()).toISOString(),
    }, "return=minimal");
    if (!updated.ok) return json(503, { error: "gateway_heartbeat_unavailable" }, origin, allowedOrigin);
    return json(200, { status: "active", server_time: new Date(now()).toISOString() }, origin, allowedOrigin);
  }

  async function gatewayInventory(request, origin, allowedOrigin) {
    const payload = await readJson(request);
    if (!payload.ok || Object.keys(payload.data).some((key) => !["cameras", "sensors"].includes(key))
      || (payload.data.cameras !== undefined && (!Array.isArray(payload.data.cameras) || payload.data.cameras.length > 500))
      || (payload.data.sensors !== undefined && (!Array.isArray(payload.data.sensors) || payload.data.sensors.length > 1000))) {
      return json(400, { error: "invalid_inventory_payload" }, origin, allowedOrigin);
    }
    const gateway = await verifySignedGateway(request, payload.text);
    if (!gateway) return json(401, { error: "gateway_signature_invalid_or_replayed" }, origin, allowedOrigin);

    const cameras = (payload.data.cameras ?? []).map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)
        || !safeString(item.camera_key, 1, 180) || !safeString(item.name, 1, 120)
        || (item.manufacturer != null && !safeString(item.manufacturer, 1, 120))
        || (item.model != null && !safeString(item.model, 1, 120))
        || !SAFE_PROTOCOLS.has(item.source_protocol ?? "unknown")
        || !CAMERA_STATES.has(item.state ?? "discovered")
        || (item.location_label != null && !safeString(item.location_label, 1, 160))
        || (item.capabilities !== undefined && !safeObject(item.capabilities))) return null;
      return {
        workspace_id: gateway.workspace_id,
        gateway_id: gateway.id,
        camera_key: item.camera_key.trim(),
        name: item.name.trim(),
        manufacturer: item.manufacturer?.trim() ?? null,
        model: item.model?.trim() ?? null,
        source_protocol: item.source_protocol ?? "unknown",
        state: item.state ?? "discovered",
        location_label: item.location_label?.trim() ?? null,
        capabilities: item.capabilities ?? {},
        last_seen_at: new Date(now()).toISOString(),
      };
    });
    if (cameras.some((item) => item === null)) return json(400, { error: "invalid_camera_inventory_item" }, origin, allowedOrigin);

    const sensors = (payload.data.sensors ?? []).map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)
        || !safeString(item.sensor_key, 1, 180) || !safeString(item.name, 1, 120)
        || !SENSOR_KINDS.has(item.sensor_kind) || !SENSOR_TRANSPORTS.has(item.transport ?? "unknown")
        || !SENSOR_STATES.has(item.state ?? "offline")
        || (item.camera_key !== undefined && !safeString(item.camera_key, 1, 180))
        || (item.capabilities !== undefined && !safeObject(item.capabilities))) return null;
      return {
        workspace_id: gateway.workspace_id,
        gateway_id: gateway.id,
        sensor_key: item.sensor_key.trim(),
        camera_key: item.camera_key?.trim() ?? null,
        camera_id: null,
        name: item.name.trim(),
        sensor_kind: item.sensor_kind,
        transport: item.transport ?? "unknown",
        state: item.state ?? "offline",
        capabilities: item.capabilities ?? {},
        last_event_at: item.last_event_at ?? null,
        last_seen_at: new Date(now()).toISOString(),
      };
    });
    if (sensors.some((item) => item === null)) return json(400, { error: "invalid_sensor_inventory_item" }, origin, allowedOrigin);

    if (cameras.length) {
      const response = await serviceRequest(
        "tikora_vision_cameras?on_conflict=gateway_id,camera_key",
        "POST", cameras, "resolution=merge-duplicates,return=minimal",
      );
      if (!response.ok) return json(503, { error: "camera_inventory_write_failed" }, origin, allowedOrigin);
    }
    if (sensors.some((item) => item.camera_key)) {
      const cameraRows = await serviceRequest(
        "tikora_vision_cameras?select=id,camera_key&gateway_id=eq." + encodeURIComponent(gateway.id),
      );
      if (!cameraRows.ok) return json(503, { error: "camera_reference_lookup_failed" }, origin, allowedOrigin);
      const cameraIds = new Map((cameraRows.data ?? []).map((item) => [item.camera_key, item.id]));
      for (const sensor of sensors) {
        if (!sensor.camera_key) continue;
        sensor.camera_id = cameraIds.get(sensor.camera_key) ?? null;
        if (!sensor.camera_id) return json(400, { error: "sensor_camera_reference_not_found" }, origin, allowedOrigin);
      }
    }
    for (const sensor of sensors) delete sensor.camera_key;
    if (sensors.length) {
      const response = await serviceRequest(
        "tikora_vision_sensors?on_conflict=gateway_id,sensor_key",
        "POST", sensors, "resolution=merge-duplicates,return=minimal",
      );
      if (!response.ok) return json(503, { error: "sensor_inventory_write_failed" }, origin, allowedOrigin);
    }

    return json(200, { status: "accepted", cameras: cameras.length, sensors: sensors.length }, origin, allowedOrigin);
  }

  async function gatewayEvents(request, origin, allowedOrigin) {
    const payload = await readJson(request);
    if (!payload.ok || Object.keys(payload.data).some((key) => key !== "events")
      || !Array.isArray(payload.data.events) || payload.data.events.length > 500) {
      return json(400, { error: "invalid_event_payload" }, origin, allowedOrigin);
    }
    const gateway = await verifySignedGateway(request, payload.text);
    if (!gateway) return json(401, { error: "gateway_signature_invalid_or_replayed" }, origin, allowedOrigin);

    const cameraRows = await serviceRequest(
      "tikora_vision_cameras?select=id,camera_key&gateway_id=eq." + encodeURIComponent(gateway.id),
    );
    const sensorRows = await serviceRequest(
      "tikora_vision_sensors?select=id,sensor_key&gateway_id=eq." + encodeURIComponent(gateway.id),
    );
    if (!cameraRows.ok || !sensorRows.ok) return json(503, { error: "gateway_inventory_lookup_failed" }, origin, allowedOrigin);
    const cameraIds = new Map((cameraRows.data ?? []).map((item) => [item.camera_key, item.id]));
    const sensorIds = new Map((sensorRows.data ?? []).map((item) => [item.sensor_key, item.id]));
    const events = payload.data.events.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)
        || !safeString(item.event_type, 2, 100) || !/^[a-z][a-z0-9_.-]{1,99}$/.test(item.event_type)
        || !["info", "notice", "warning", "critical"].includes(item.severity ?? "notice")
        || (item.camera_key !== undefined && (typeof item.camera_key !== "string" || !cameraIds.has(item.camera_key)))
        || (item.sensor_key !== undefined && (typeof item.sensor_key !== "string" || !sensorIds.has(item.sensor_key)))
        || (item.details !== undefined && !safeObject(item.details, 32768))) return null;
      const occurredAt = item.occurred_at === undefined ? new Date(now()).toISOString() : item.occurred_at;
      if (typeof occurredAt !== "string" || !Number.isFinite(Date.parse(occurredAt))) return null;
      return {
        workspace_id: gateway.workspace_id,
        gateway_id: gateway.id,
        camera_id: item.camera_key ? cameraIds.get(item.camera_key) : null,
        sensor_id: item.sensor_key ? sensorIds.get(item.sensor_key) : null,
        event_type: item.event_type,
        severity: item.severity ?? "notice",
        occurred_at: new Date(occurredAt).toISOString(),
        details: item.details ?? {},
      };
    });
    if (events.some((item) => item === null)) return json(400, { error: "invalid_event_item" }, origin, allowedOrigin);
    if (events.length) {
      const response = await serviceRequest("tikora_vision_events", "POST", events, "return=minimal");
      if (!response.ok) return json(503, { error: "event_ingestion_failed" }, origin, allowedOrigin);
    }
    return json(200, { status: "accepted", events: events.length }, origin, allowedOrigin);
  }

  return async function handleVisionGatewayRequest(request) {
    const decision = originDecision(request);
    if (!decision.ok) return json(403, { error: "origin_not_allowed" }, decision.origin, decision.allowedOrigin);
    const { origin, allowedOrigin } = decision;
    if (request.method === "OPTIONS") {
      return json(204, {}, origin, allowedOrigin || !origin);
    }
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "");
    if (request.method === "GET" && pathname.endsWith("/v1/health")) {
      return json(200, { ok: true, service: "tikora-vision-gateway", protocol: "1" }, origin, allowedOrigin);
    }
    if (request.method === "POST" && pathname.endsWith("/v1/pairing/claim")) {
      return claimPairing(request, origin, allowedOrigin);
    }
    if (request.method === "POST" && pathname.endsWith("/v1/pairing/complete")) {
      return completePairing(request, origin, allowedOrigin);
    }
    if (request.method === "POST" && pathname.endsWith("/v1/gateway/heartbeat")) {
      return gatewayHeartbeat(request, origin, allowedOrigin);
    }
    if (request.method === "POST" && pathname.endsWith("/v1/gateway/inventory")) {
      return gatewayInventory(request, origin, allowedOrigin);
    }
    if (request.method === "POST" && pathname.endsWith("/v1/gateway/events")) {
      return gatewayEvents(request, origin, allowedOrigin);
    }
    const match = pathname.match(/\/v1\/workspaces\/([0-9a-f-]+)\/pairing-sessions$/i);
    if (request.method === "POST" && match) {
      if (origin && !allowedOrigin) return json(403, { error: "origin_not_allowed" }, origin, allowedOrigin);
      return createPairingSession(request, match[1], origin, allowedOrigin);
    }
    return json(404, { error: "route_not_found" }, origin, allowedOrigin);
  };
}
