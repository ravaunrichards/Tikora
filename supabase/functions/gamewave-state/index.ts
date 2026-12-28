import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { advanceAuthoritativeState, validateStateShape } from "./simulation.ts";

const allowedOrigin = Deno.env.get("GAMEWAVE_ALLOWED_ORIGIN")?.trim() || "https://gamewave-web.onrender.com";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin"
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "GET" && request.method !== "POST") return response({ error: "method_not_allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return response({ error: "authentication_required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return response({ error: "server_not_configured" }, 503);
  const requestOrigin = request.headers.get("Origin");
  if (requestOrigin && requestOrigin !== allowedOrigin) return response({ error: "origin_not_allowed" }, 403);

  const token = authorization.slice("Bearer ".length);
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return response({ error: "invalid_session" }, 401);

  const service = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  let sessionId = "";
  let input: { direction?: number } | null = null;
  let afterSequence = 0;
  if (request.method === "GET") {
    const url = new URL(request.url);
    sessionId = url.searchParams.get("sessionId") ?? "";
    const rawAfterSequence = url.searchParams.get("afterSequence") ?? "0";
    afterSequence = Number(rawAfterSequence);
    if (!Number.isSafeInteger(afterSequence) || afterSequence < 0) return response({ error: "invalid_after_sequence" }, 400);
  } else {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > 20000) return response({ error: "payload_too_large" }, 413);
    let body: { sessionId?: string; input?: { direction?: number } };
    try {
      const rawBody = await request.text();
      if (rawBody.length > 20000) return response({ error: "payload_too_large" }, 413);
      const parsed: unknown = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return response({ error: "invalid_body" }, 400);
      }
      body = parsed as { sessionId?: string; input?: { direction?: number } };
    } catch { return response({ error: "invalid_json" }, 400); }
    sessionId = body.sessionId ?? "";
    input = body.input ?? null;
  }

  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return response({ error: "invalid_session_id" }, 400);

  const { data: session, error: sessionError } = await service
    .from("gamewave_sessions")
    .select("id,room_id,status,host_user_id,game_key")
    .eq("id", sessionId)
    .maybeSingle();
  if (sessionError || !session) return response({ error: "session_not_found" }, 404);

  const { data: membership, error: memberError } = await service
    .from("gamewave_room_members")
    .select("role")
    .eq("room_id", session.room_id)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (memberError || !membership) return response({ error: "room_membership_required" }, 403);

  if (request.method === "GET") {
    const { data: snapshot, error } = await service
      .from("gamewave_state_snapshots")
      .select("sequence,state,created_at")
      .eq("session_id", sessionId)
      .order("sequence", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return response({ error: "snapshot_read_failed" }, 500);
    if (snapshot && snapshot.sequence <= afterSequence) {
      return response({ sessionId, status: session.status, snapshot: null, unchanged: true });
    }
    return response({ sessionId, status: session.status, snapshot: snapshot ?? null, unchanged: false });
  }

  if (!input || typeof input.direction !== "number" || !Number.isInteger(input.direction) || ![-1, 0, 1].includes(input.direction)) {
    return response({ error: "invalid_input" }, 400);
  }
  if (membership.role === "spectator") return response({ error: "player_role_required" }, 403);
  if (membership.role === "player") {
    const { data: permissions, error: permissionError } = await service
      .from("gamewave_room_media_permissions")
      .select("allow_game_input")
      .eq("room_id", session.room_id)
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (permissionError) return response({ error: "game_input_permission_lookup_failed" }, 500);
    if (permissions?.allow_game_input !== true) return response({ error: "game_input_permission_denied" }, 403);
  }
  if (session.status !== "running") return response({ error: "session_not_running" }, 409);

  // The server owns simulation state. Clients can submit only a direction input.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: latest, error: latestError } = await service
      .from("gamewave_state_snapshots")
      .select("sequence,state")
      .eq("session_id", sessionId)
      .order("sequence", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latestError) return response({ error: "snapshot_read_failed" }, 500);

    const expectedSequence = latest?.sequence ?? 0;
    const nextState = advanceAuthoritativeState(session.game_key, latest?.state ?? null, authData.user.id, input.direction);
    if (!nextState) return response({ error: "game_state_not_running_or_player_eliminated" }, 409);
    const shapeError = validateStateShape(nextState);
    if (shapeError) return response({ error: shapeError }, 400);
    const serialized = JSON.stringify(nextState);
    if (serialized.length > 16000) return response({ error: "state_too_large" }, 413);

    const { data: writtenSequence, error: writeError } = await service.rpc("gamewave_commit_simulation_snapshot", {
      p_session_id: sessionId,
      p_actor_user_id: authData.user.id,
      p_expected_sequence: expectedSequence,
      p_state: nextState
    });
    if (!writeError) return response({ ok: true, sessionId, sequence: writtenSequence, state: nextState }, 201);
    const message = writeError.message ?? "";
    if (message.includes("stale_sequence") || message.includes("40001")) continue;
    if (message.includes("session_not_running")) return response({ error: "session_not_running" }, 409);
    if (message.includes("player_membership_required")) return response({ error: "player_role_required" }, 403);
    if (message.includes("input_rate_limited")) return response({ error: "input_rate_limited" }, 429);
    if (message.includes("session_not_found")) return response({ error: "session_not_found" }, 404);
    return response({ error: "simulation_commit_failed" }, 500);
  }
  return response({ error: "concurrent_input_conflict_retry" }, 409);
});
