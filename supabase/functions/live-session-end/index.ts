import { createClient } from "npm:@supabase/supabase-js@2";
import { RoomServiceClient } from "npm:livekit-server-sdk@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("TIKORA_WEB_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" }
});

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond({ error: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitKey = Deno.env.get("LIVEKIT_API_KEY");
  const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET");
  if (!url || !anon || !service || !livekitUrl || !livekitKey || !livekitSecret) {
    return respond({ error: "LIVE service is not configured" }, 503);
  }

  const auth = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await auth.auth.getUser(authorization.slice(7));
  if (authError || !authData.user) return respond({ error: "Invalid or expired session" }, 401);

  let body: { session_id?: string };
  try { body = await request.json(); }
  catch { return respond({ error: "Request body must be valid JSON" }, 400); }
  if (!body.session_id || !/^[0-9a-f-]{36}$/i.test(body.session_id)) {
    return respond({ error: "A valid LIVE session_id is required" }, 400);
  }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: session, error: sessionError } = await admin.from("live_sessions")
    .select("id,host_user_id,room_name,status").eq("id", body.session_id).maybeSingle();
  if (sessionError) return respond({ error: "Unable to load LIVE session" }, 500);
  if (!session || session.host_user_id !== authData.user.id) return respond({ error: "Only the LIVE host can end this session" }, 403);
  if (session.status !== "live") return respond({ error: "LIVE session has already ended" }, 409);

  try {
    const roomService = new RoomServiceClient(livekitUrl, livekitKey, livekitSecret);
    await roomService.deleteRoom(session.room_name);
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Unable to close the LiveKit room" }, 502);
  }

  const endedAt = new Date().toISOString();
  const { error: updateError } = await admin.from("live_sessions").update({
    status: "ended",
    ended_at: endedAt,
    updated_at: endedAt
  }).eq("id", session.id).eq("host_user_id", authData.user.id);
  if (updateError) return respond({ error: "The room closed but the session status could not be updated. Contact support." }, 500);

  await admin.from("live_participants").update({ status: "left", left_at: endedAt })
    .eq("session_id", session.id).eq("status", "active");
  return respond({ session_id: session.id, status: "ended", ended_at: endedAt });
});
