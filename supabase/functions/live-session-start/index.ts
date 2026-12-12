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
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: {
    title?: string;
    description?: string;
    visibility?: "public" | "followers" | "subscribers" | "private";
    broadcast_mode?: "video_audio" | "audio_only" | "gaming";
    game_title?: string;
    allow_cohost?: boolean;
    allow_multi_guest?: boolean;
    max_cohosts?: number;
  };
  try { body = await request.json(); }
  catch { return respond({ error: "Request body must be valid JSON" }, 400); }

  const title = body.title?.trim() ?? "";
  const description = body.description?.trim() ?? "";
  const visibility = body.visibility ?? "public";
  const mode = body.broadcast_mode ?? "video_audio";
  const gameTitle = body.game_title?.trim() ?? "";
  const maxCoHosts = body.max_cohosts ?? 3;

  if (title.length < 1 || title.length > 120) return respond({ error: "LIVE title must be 1–120 characters" }, 400);
  if (description.length > 1000) return respond({ error: "LIVE description is limited to 1,000 characters" }, 400);
  if (!["public", "followers", "subscribers", "private"].includes(visibility)) return respond({ error: "Invalid LIVE visibility" }, 400);
  if (!["video_audio", "audio_only", "gaming"].includes(mode)) return respond({ error: "Invalid LIVE broadcast mode" }, 400);
  if (!Number.isInteger(maxCoHosts) || maxCoHosts < 0 || maxCoHosts > 3) return respond({ error: "Co-host capacity must be between 0 and 3" }, 400);
  if (mode === "gaming" && (gameTitle.length < 1 || gameTitle.length > 100)) return respond({ error: "Gaming LIVE requires a game title (1–100 characters)" }, 400);

  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("account_status").eq("id", authData.user.id).maybeSingle();
  if (profileError) return respond({ error: "Unable to verify account status" }, 500);
  if (!profile || profile.account_status !== "active") return respond({ error: "This account cannot start a LIVE" }, 403);

  const { data: activeSession, error: activeSessionError } = await admin.from("live_sessions")
    .select("id").eq("host_user_id", authData.user.id).eq("status", "live").limit(1).maybeSingle();
  if (activeSessionError) return respond({ error: "Unable to check existing LIVE sessions" }, 500);
  if (activeSession) return respond({ error: "End your current LIVE before starting another broadcast" }, 409);

  const roomName = `tikora-${crypto.randomUUID()}`;
  const roomService = new RoomServiceClient(livekitUrl, livekitKey, livekitSecret);
  let roomCreated = false;
  try {
    await roomService.createRoom({
      name: roomName,
      emptyTimeout: 60,
      departureTimeout: 30,
      maxParticipants: 10000,
      metadata: JSON.stringify({ product: "TIKORA", title, mode })
    });
    roomCreated = true;

    const { data: session, error: insertError } = await admin.from("live_sessions").insert({
      host_user_id: authData.user.id,
      room_name: roomName,
      title,
      description,
      status: "live",
      visibility,
      allow_cohost: body.allow_cohost ?? true,
      allow_multi_guest: body.allow_multi_guest ?? true,
      max_cohosts: maxCoHosts,
      broadcast_mode: mode,
      game_title: mode === "gaming" ? gameTitle : null,
      cohost_layout: "grid_2",
      started_at: new Date().toISOString()
    }).select("id,title,room_name,status,broadcast_mode,visibility,max_cohosts").single();

    if (insertError || !session) {
      await roomService.deleteRoom(roomName);
      return respond({ error: insertError?.message ?? "Unable to create LIVE session" }, 500);
    }
    return respond({ session });
  } catch (error) {
    if (roomCreated) {
      try { await roomService.deleteRoom(roomName); } catch { /* cleanup is best effort */ }
    }
    return respond({ error: error instanceof Error ? error.message : "Unable to start LIVE" }, 500);
  }
});
