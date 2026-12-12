import { authorizeLiveJoin } from "../../../security/live-safety/live-join-policy.ts";
import type { LiveParticipantRole, LiveVisibility } from "../../../shared/types/live.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("TIKORA_WEB_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function respond(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond({ error: "Authentication required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
  const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");
  if (!supabaseUrl || !anonKey || !serviceKey || !livekitUrl || !livekitApiKey || !livekitApiSecret) {
    return respond({ error: "LIVE service is not configured" }, 503);
  }

  const jwt = authorization.slice("Bearer ".length);
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
  const user = authData.user;
  if (authError || !user) return respond({ error: "Invalid or expired session" }, 401);

  let payload: { session_id?: string };
  try {
    payload = await request.json();
  } catch {
    return respond({ error: "Request body must be valid JSON" }, 400);
  }
  if (!payload.session_id || !/^[0-9a-f-]{36}$/i.test(payload.session_id)) {
    return respond({ error: "A valid LIVE session_id is required" }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: profile, error: profileError } = await admin
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  if (profileError) return respond({ error: "Unable to verify account status" }, 500);
  if (!profile || profile.account_status !== "active") return respond({ error: "This account cannot join LIVE sessions" }, 403);

  const { data: live, error: liveError } = await admin
    .from("live_sessions")
    .select("id,host_user_id,room_name,status,visibility,allow_cohost,allow_multi_guest,broadcast_mode,cohost_layout")
    .eq("id", payload.session_id).maybeSingle();
  if (liveError) return respond({ error: "Unable to load LIVE session" }, 500);
  if (!live || live.status !== "live") return respond({ error: "LIVE session is not active" }, 404);

  const isHost = live.host_user_id === user.id;
  const { data: membership, error: membershipError } = await admin
    .from("live_participants").select("role,status")
    .eq("session_id", live.id).eq("user_id", user.id).maybeSingle();
  if (membershipError) return respond({ error: "Unable to verify LIVE membership" }, 500);

  const isActiveMember = membership?.status === "active";
  const role = (isHost ? "host" : isActiveMember ? membership.role : "viewer") as LiveParticipantRole;
  if (!isHost && isActiveMember && !["cohost", "guest", "moderator", "viewer"].includes(role)) {
    return respond({ error: "Invalid LIVE participant role" }, 403);
  }

  let isFollower = false;
  if (!isHost && !isActiveMember && live.visibility === "followers") {
    const { data: follow, error: followError } = await admin.from("follows")
      .select("follower_id").eq("follower_id", user.id)
      .eq("following_id", live.host_user_id).maybeSingle();
    if (followError) return respond({ error: "Unable to verify LIVE access" }, 500);
    isFollower = Boolean(follow);
  }

  const { data: blockRows, error: blockError } = await admin.from("user_blocks")
    .select("blocker_id")
    .or(`and(blocker_id.eq.${user.id},blocked_id.eq.${live.host_user_id}),and(blocker_id.eq.${live.host_user_id},blocked_id.eq.${user.id})`)
    .limit(1);
  if (blockError) return respond({ error: "Unable to verify LIVE safety restrictions" }, 500);

  const decision = authorizeLiveJoin({
    accountStatus: profile.account_status,
    sessionStatus: live.status,
    visibility: live.visibility as LiveVisibility,
    role,
    isHost,
    isActiveParticipant: isActiveMember,
    isFollower,
    isBlocked: Boolean(blockRows?.length),
    allowCoHost: live.allow_cohost,
    allowMultiGuest: live.allow_multi_guest
  });
  if (!decision.allowed) return respond({ error: decision.reason }, 403);

  const canPublish = decision.canPublish;
  const { data: cohostTeams, error: teamsError } = await admin.from("live_participants")
    .select("user_id,team_side")
    .eq("session_id", live.id).eq("role", "cohost").eq("status", "active");
  if (teamsError) return respond({ error: "Unable to load LIVE team layout" }, 500);

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: user.id,
    ttl: 900
  });
  token.addGrant({
    roomJoin: true,
    room: live.room_name,
    canPublish,
    canPublishData: true,
    canSubscribe: true
  });

  return respond({
    serverUrl: livekitUrl,
    token: await token.toJwt(),
    role,
    sessionId: live.id,
    userId: user.id,
    canPublish,
    broadcastMode: live.broadcast_mode,
    cohostLayout: live.cohost_layout,
    hostUserId: live.host_user_id,
    cohostTeams: cohostTeams ?? []
  });
});
