import { AccessToken, LiveKitAPI, TrackSource } from "npm:livekit-server-sdk@2.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { allowedPublishSources, canJoinBroadcast, isBroadcastAction, isConnectedHost, isUuid, participantIdentityMatchesUser } from "./validation.ts";

const allowedOrigin = Deno.env.get("GAMEWAVE_ALLOWED_ORIGIN")?.trim() || "https://gamewave-web.onrender.com";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

function safeSession(session: { id: string; room_id: string; status: string; expires_at: string; created_at: string }) {
  return {
    id: session.id,
    roomId: session.room_id,
    status: session.status,
    expiresAt: session.expires_at,
    createdAt: session.created_at
  };
}

async function issueLiveKitToken(input: {
  userId: string;
  roomId: string;
  publishSources: string[];
}) {
  const serverUrl = Deno.env.get("LIVEKIT_URL")?.trim();
  const apiKey = Deno.env.get("LIVEKIT_API_KEY")?.trim();
  const apiSecret = Deno.env.get("LIVEKIT_API_SECRET")?.trim();
  if (!serverUrl || !apiKey || !apiSecret || !/^wss:\/\//i.test(serverUrl)) {
    throw new Error("livekit_not_configured");
  }

  // Room and participant identifiers are opaque UUIDs; no email or display name is sent to LiveKit.
  const roomName = "gamewave-" + input.roomId;
  const accessToken = new AccessToken(apiKey, apiSecret, {
    identity: input.userId,
    ttl: "15m"
  });
  accessToken.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: input.publishSources.length > 0,
    canPublishData: false,
    canPublishSources: input.publishSources.map(source => ({
      camera: TrackSource.CAMERA,
      microphone: TrackSource.MICROPHONE,
      screen_share: TrackSource.SCREEN_SHARE,
      screen_share_audio: TrackSource.SCREEN_SHARE_AUDIO
    }[source])).filter((source): source is TrackSource => source !== undefined),
    canSubscribe: true
  });
  return {
    provider: "livekit",
    serverUrl,
    roomName,
    token: await accessToken.toJwt(),
    canPublish: input.publishSources.length > 0,
    publishSources: input.publishSources,
    canSubscribe: true
  };
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response({ error: "method_not_allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return response({ error: "authentication_required" }, 401);
  const requestOrigin = request.headers.get("Origin");
  if (requestOrigin && requestOrigin !== allowedOrigin) return response({ error: "origin_not_allowed" }, 403);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return response({ error: "server_not_configured" }, 503);

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 8000) return response({ error: "payload_too_large" }, 413);
  let body: { action?: string; roomId?: string; broadcastSessionId?: string; targetUserId?: string };
  try {
    const raw = await request.text();
    if (raw.length > 8000) return response({ error: "payload_too_large" }, 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return response({ error: "invalid_body" }, 400);
    body = parsed as typeof body;
  } catch {
    return response({ error: "invalid_json" }, 400);
  }

  if (!isBroadcastAction(body.action)) return response({ error: "invalid_action" }, 400);
  if (!isUuid(body.roomId)) return response({ error: "invalid_room_id" }, 400);
  if ((body.action === "remove_participant" || body.action === "sync_member_permissions") && !isUuid(body.targetUserId)) {
    return response({ error: "invalid_target_user_id" }, 400);
  }
  if (body.action === "end" && !isUuid(body.broadcastSessionId)) {
    return response({ error: "invalid_broadcast_session_id" }, 400);
  }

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
  const { data: room, error: roomError } = await service
    .from("gamewave_rooms")
    .select("id,host_user_id,status")
    .eq("id", body.roomId)
    .maybeSingle();
  if (roomError || !room) return response({ error: "room_not_found" }, 404);

  const { data: membership, error: membershipError } = await service
    .from("gamewave_room_members")
    .select("role,state")
    .eq("room_id", body.roomId)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (membershipError || !membership || !canJoinBroadcast({ memberRole: membership.role, memberState: membership.state })) {
    return response({ error: "connected_room_membership_required" }, 403);
  }

  const isHost = isConnectedHost({
    roomHostUserId: room.host_user_id,
    userId: authData.user.id,
    memberRole: membership.role,
    memberState: membership.state
  });

  if (body.action === "join") {
    const { data: active, error: activeError } = await service
      .from("gamewave_broadcast_sessions")
      .select("id,room_id,status,expires_at,created_at")
      .eq("room_id", body.roomId)
      .eq("status", "prepared")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (activeError) return response({ error: "broadcast_session_lookup_failed" }, 500);
    if (!active) return response({ error: "broadcast_not_live" }, 404);
    let publishSources: string[];
    if (isHost) {
      publishSources = allowedPublishSources("host", null);
    } else {
      const { data: permissions, error: permissionError } = await service
        .from("gamewave_room_media_permissions")
        .select("allow_camera,allow_microphone,allow_screen_share")
        .eq("room_id", body.roomId)
        .eq("user_id", authData.user.id)
        .maybeSingle();
      if (permissionError) return response({ error: "media_permissions_lookup_failed" }, 500);
      publishSources = allowedPublishSources(membership.role, permissions ?? null);
    }

    let credentials;
    try {
      credentials = await issueLiveKitToken({
        userId: authData.user.id,
        roomId: body.roomId,
        publishSources
      });
    } catch (error) {
      if (error instanceof Error && error.message === "livekit_not_configured") {
        return response({ error: "livekit_not_configured" }, 503);
      }
      return response({ error: "livekit_token_issue_failed" }, 500);
    }
    return response({
      session: safeSession(active),
      providerConfigured: true,
      publishReady: isHost,
      ...credentials
    });
  }

  if (body.action === "sync_member_permissions") {
    if (!isHost) return response({ error: "active_host_membership_required" }, 403);
    if (body.targetUserId === authData.user.id) return response({ error: "cannot_edit_host_permissions" }, 400);

    const { data: targetMember, error: targetMemberError } = await service
      .from("gamewave_room_members")
      .select("role,state")
      .eq("room_id", body.roomId)
      .eq("user_id", body.targetUserId!)
      .maybeSingle();
    if (targetMemberError) return response({ error: "target_membership_lookup_failed" }, 500);
    if (!targetMember || !["player", "spectator"].includes(targetMember.role)) {
      return response({ error: "target_participant_not_found" }, 404);
    }

    const { data: permissions, error: permissionError } = await service
      .from("gamewave_room_media_permissions")
      .select("allow_camera,allow_microphone,allow_screen_share")
      .eq("room_id", body.roomId)
      .eq("user_id", body.targetUserId!)
      .maybeSingle();
    if (permissionError) return response({ error: "media_permissions_lookup_failed" }, 500);
    const publishSources = allowedPublishSources(targetMember.role, permissions ?? null);

    const livekitUrl = Deno.env.get("LIVEKIT_URL")?.trim();
    const livekitKey = Deno.env.get("LIVEKIT_API_KEY")?.trim();
    const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET")?.trim();
    if (!livekitUrl || !livekitKey || !livekitSecret) {
      return response({ updated: false, connected: false, providerConfigured: false });
    }
    try {
      const host = livekitUrl.replace(/^wss:/i, "https:");
      const livekit = new LiveKitAPI({ host, apiKey: livekitKey, secret: livekitSecret });
      const sources = publishSources.map(source => ({
        camera: TrackSource.CAMERA,
        microphone: TrackSource.MICROPHONE,
        screen_share: TrackSource.SCREEN_SHARE,
        screen_share_audio: TrackSource.SCREEN_SHARE_AUDIO
      }[source])).filter((source): source is TrackSource => source !== undefined);
      const roomName = "gamewave-" + body.roomId;
      const participants = await livekit.room.listParticipants(roomName);
      const userParticipants = participants.filter(participant =>
        participantIdentityMatchesUser(participant.identity, body.targetUserId!)
      );
      if (!userParticipants.length) {
        return response({ updated: false, connected: false, providerConfigured: true, publishSources });
      }
      for (const participant of userParticipants) {
        await livekit.room.updateParticipant(
          roomName,
          participant.identity,
          undefined,
          {
            canPublish: sources.length > 0,
            canSubscribe: true,
            canPublishData: false,
            canPublishSources: sources
          }
        );
      }
      return response({
        updated: true,
        connected: true,
        participantConnections: userParticipants.length,
        providerConfigured: true,
        publishSources
      });
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      if (message.includes("not found") || message.includes("not_found")) {
        return response({ updated: false, connected: false, providerConfigured: true, publishSources });
      }
      return response({ error: "livekit_permission_update_failed" }, 502);
    }
  }

  if (!isHost) return response({ error: "active_host_membership_required" }, 403);

  if (body.action === "remove_participant") {
    // Only a prior host moderation event authorizes removing this identity from the live room.
    const { data: stillMember, error: memberLookupError } = await service
      .from("gamewave_room_members")
      .select("user_id")
      .eq("room_id", body.roomId)
      .eq("user_id", body.targetUserId!)
      .maybeSingle();
    if (memberLookupError) return response({ error: "moderation_membership_lookup_failed" }, 500);
    if (stillMember) return response({ error: "target_still_room_member" }, 409);

    const { data: moderation, error: moderationLookupError } = await service
      .from("gamewave_audit_events")
      .select("id")
      .eq("room_id", body.roomId)
      .in("event_type", ["room.member_kicked", "room.member_banned"])
      .eq("details->>target_user_id", body.targetUserId!)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (moderationLookupError) return response({ error: "moderation_audit_lookup_failed" }, 500);
    if (!moderation) return response({ error: "moderation_event_required" }, 403);

    const livekitUrl = Deno.env.get("LIVEKIT_URL")?.trim();
    const livekitKey = Deno.env.get("LIVEKIT_API_KEY")?.trim();
    const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET")?.trim();
    if (!livekitUrl || !livekitKey || !livekitSecret) {
      return response({ removed: false, providerConfigured: false });
    }
    try {
      const host = livekitUrl.replace(/^wss:/i, "https:");
      const livekit = new LiveKitAPI({ host, apiKey: livekitKey, secret: livekitSecret });
      const roomName = "gamewave-" + body.roomId;
      const participants = await livekit.room.listParticipants(roomName);
      const userParticipants = participants.filter(participant =>
        participantIdentityMatchesUser(participant.identity, body.targetUserId!)
      );
      for (const participant of userParticipants) {
        await livekit.room.removeParticipant(roomName, participant.identity);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      if (!message.includes("not found") && !message.includes("not_found")) {
        return response({ error: "livekit_participant_removal_failed" }, 502);
      }
    }
    return response({ removed: true, providerConfigured: true });
  }

  if (body.action === "status") {
    const { data, error } = await service
      .from("gamewave_broadcast_sessions")
      .select("id,room_id,status,expires_at,created_at")
      .eq("room_id", body.roomId)
      .eq("host_user_id", authData.user.id)
      .eq("status", "prepared")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (error) return response({ error: "broadcast_status_failed" }, 500);
    return response({
      session: data ? safeSession(data) : null,
      providerConfigured: Boolean(Deno.env.get("LIVEKIT_URL") && Deno.env.get("LIVEKIT_API_KEY") && Deno.env.get("LIVEKIT_API_SECRET"))
    });
  }

  if (body.action === "prepare") {
    if (room.status === "closed") return response({ error: "room_closed" }, 409);
    const now = new Date();
    const nowIso = now.toISOString();
    const { error: expireError } = await service
      .from("gamewave_broadcast_sessions")
      .update({ status: "expired", updated_at: nowIso })
      .eq("room_id", body.roomId)
      .eq("host_user_id", authData.user.id)
      .eq("status", "prepared")
      .lte("expires_at", nowIso);
    if (expireError) return response({ error: "broadcast_expiry_update_failed" }, 500);

    const { data: existing, error: existingError } = await service
      .from("gamewave_broadcast_sessions")
      .select("id,room_id,status,expires_at,created_at")
      .eq("room_id", body.roomId)
      .eq("host_user_id", authData.user.id)
      .eq("status", "prepared")
      .gt("expires_at", nowIso)
      .maybeSingle();
    if (existingError) return response({ error: "broadcast_session_lookup_failed" }, 500);
    if (existing) return response({ session: safeSession(existing), providerConfigured: Boolean(Deno.env.get("LIVEKIT_URL") && Deno.env.get("LIVEKIT_API_KEY") && Deno.env.get("LIVEKIT_API_SECRET")) });

    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
    const { data: created, error: createError } = await service
      .from("gamewave_broadcast_sessions")
      .insert({ room_id: body.roomId, host_user_id: authData.user.id, status: "prepared", expires_at: expiresAt })
      .select("id,room_id,status,expires_at,created_at")
      .single();
    if (createError) {
      if (createError.code === "23505") return response({ error: "broadcast_session_already_prepared" }, 409);
      return response({ error: "broadcast_session_create_failed" }, 500);
    }
    return response({ session: safeSession(created), providerConfigured: Boolean(Deno.env.get("LIVEKIT_URL") && Deno.env.get("LIVEKIT_API_KEY") && Deno.env.get("LIVEKIT_API_SECRET")) }, 201);
  }

  const { data: target, error: targetError } = await service
    .from("gamewave_broadcast_sessions")
    .select("id,room_id,status,expires_at,created_at")
    .eq("id", body.broadcastSessionId!)
    .eq("room_id", body.roomId)
    .eq("host_user_id", authData.user.id)
    .maybeSingle();
  if (targetError || !target) return response({ error: "broadcast_session_not_found" }, 404);
  if (target.status !== "prepared") return response({ error: "broadcast_session_not_active" }, 409);

  const livekitUrl = Deno.env.get("LIVEKIT_URL")?.trim();
  const livekitKey = Deno.env.get("LIVEKIT_API_KEY")?.trim();
  const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET")?.trim();
  if (livekitUrl && livekitKey && livekitSecret) {
    try {
      const host = livekitUrl.replace(/^wss:/i, "https:");
      const livekit = new LiveKitAPI({ host, apiKey: livekitKey, secret: livekitSecret });
      await livekit.room.deleteRoom("gamewave-" + body.roomId);
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      // A prepared authorization may be ended before the host ever creates a LiveKit room.
      if (!message.includes("not found") && !message.includes("not_found")) {
        return response({ error: "livekit_room_end_failed" }, 502);
      }
    }
  }

  const { data: ended, error: endError } = await service
    .from("gamewave_broadcast_sessions")
    .update({ status: "ended", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", target.id)
    .eq("status", "prepared")
    .select("id,room_id,status,expires_at,created_at")
    .single();
  if (endError || !ended) return response({ error: "broadcast_session_end_failed" }, 500);
  return response({ session: safeSession(ended), providerConfigured: Boolean(Deno.env.get("LIVEKIT_URL") && Deno.env.get("LIVEKIT_API_KEY") && Deno.env.get("LIVEKIT_API_SECRET")) });
});