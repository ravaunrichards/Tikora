import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { RoomServiceClient } from "npm:livekit-server-sdk@2.21.0";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const BATCH_SIZE = 500;

function getSupabaseAdminKey(): string | undefined {
  const configuredSecretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (configuredSecretKeys) {
    try {
      const keyMap = JSON.parse(configuredSecretKeys) as Record<string, unknown>;
      const defaultSecret = keyMap.default;
      if (typeof defaultSecret === 'string' && defaultSecret.trim()) return defaultSecret;
      const availableSecret = Object.values(keyMap).find(
        (value) => typeof value === 'string' && value.trim().length > 0,
      );
      if (typeof availableSecret === 'string') return availableSecret;
    } catch {
      // Retain compatibility with the legacy injected key during migration.
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? undefined;
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function liveKitHttpUrl(value: string): string {
  const endpoint = new URL(value.trim());
  if (endpoint.protocol === "wss:") endpoint.protocol = "https:";
  else if (endpoint.protocol === "ws:") endpoint.protocol = "http:";
  if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost") {
    throw new Error("LIVEKIT_URL must use a secure wss:// or https:// endpoint.");
  }
  return endpoint.toString().replace(/\/$/, "");
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const secret = request.headers.get("x-tikora-cleanup-token") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = getSupabaseAdminKey();
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
  const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");

  if (!secret || secret.length !== 64) return json({ error: "Unauthorized" }, 401);
  if (!supabaseUrl || !serviceRoleKey || !livekitUrl || !livekitApiKey || !livekitApiSecret) {
    return json({ error: "MeetWave cleanup is not configured; no meetings were changed" }, 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authorized, error: authorizationError } = await admin.rpc(
    "verify_tikora_live_room_cleanup_secret",
    { p_secret: secret },
  );
  if (authorizationError) {
    console.error("MeetWave cleanup authorization check failed:", authorizationError.message);
    return json({ error: "Cleanup authorization is unavailable" }, 503);
  }
  if (authorized !== true) return json({ error: "Unauthorized" }, 401);

  let livekit: RoomServiceClient;
  try {
    livekit = new RoomServiceClient(liveKitHttpUrl(livekitUrl), livekitApiKey, livekitApiSecret);
  } catch (error) {
    console.error("Invalid LiveKit configuration:", error instanceof Error ? error.message : "unknown");
    return json({ error: "LiveKit configuration is invalid; no meetings were changed" }, 503);
  }

  let providerRooms;
  try {
    providerRooms = await livekit.listRooms();
  } catch (error) {
    console.error("MeetWave LiveKit inventory failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "LiveKit room inventory unavailable; no meetings were changed" }, 503);
  }

  const providerRoomNames = new Set((providerRooms ?? []).map((room) => room.name));
  const { data: meetings, error: meetingsError } = await admin
    .from("mw_meetings")
    .select("id, meeting_code, created_at, updated_at")
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(BATCH_SIZE);

  if (meetingsError) {
    console.error("MeetWave active meeting query failed:", meetingsError.message);
    return json({ error: "Could not read active MeetWave meetings" }, 500);
  }

  const now = Date.now();
  let checked = 0;
  let liveRoomsPreserved = 0;
  let ended = 0;
  let recentlyInactive = 0;
  let participantRowsReconciled = 0;
  const failures: string[] = [];

  for (const meeting of meetings ?? []) {
    checked++;
    const roomExists = providerRoomNames.has(meeting.meeting_code);
    let liveParticipants: Array<{ identity: string }> = [];

    if (roomExists) {
      try {
        liveParticipants = await livekit.listParticipants(meeting.meeting_code);
      } catch (error) {
        console.error("Could not inspect MeetWave LiveKit room:", meeting.meeting_code,
          error instanceof Error ? error.message : "unknown");
        failures.push(meeting.meeting_code);
        continue;
      }
    }

    if (liveParticipants.length > 0) {
      liveRoomsPreserved++;
      const connected = new Set(liveParticipants.map((participant) => participant.identity));
      const { data: participants, error: participantReadError } = await admin
        .from("mw_participants")
        .select("user_subject, status")
        .eq("meeting_id", meeting.id)
        .eq("status", "joined");

      if (participantReadError) {
        failures.push(meeting.meeting_code);
        continue;
      }

      for (const participant of participants ?? []) {
        if (connected.has(participant.user_subject)) {
          const { error } = await admin.from("mw_participants")
            .update({ updated_at: new Date(now).toISOString() })
            .eq("meeting_id", meeting.id)
            .eq("user_subject", participant.user_subject)
            .eq("status", "joined");
          if (error) failures.push(meeting.meeting_code);
        } else {
          const { error } = await admin.from("mw_participants")
            .update({ status: "left", updated_at: new Date(now).toISOString() })
            .eq("meeting_id", meeting.id)
            .eq("user_subject", participant.user_subject)
            .eq("status", "joined");
          if (error) failures.push(meeting.meeting_code);
          else participantRowsReconciled++;
        }
      }
      continue;
    }

    const { data: activityRows, error: activityError } = await admin
      .from("mw_participants")
      .select("updated_at")
      .eq("meeting_id", meeting.id);

    if (activityError) {
      failures.push(meeting.meeting_code);
      continue;
    }

    const activityTimes = [meeting.created_at, meeting.updated_at,
      ...(activityRows ?? []).map((row) => row.updated_at)]
      .filter(Boolean)
      .map((value) => new Date(value as string).getTime())
      .filter(Number.isFinite);
    const lastActivity = activityTimes.length ? Math.max(...activityTimes) : 0;
    if (!lastActivity || now - lastActivity < INACTIVITY_TIMEOUT_MS) {
      recentlyInactive++;
      continue;
    }

    // Recheck LiveKit immediately before closure to protect reconnecting participants.
    if (roomExists) {
      try {
        const recheck = await livekit.listParticipants(meeting.meeting_code);
        if (recheck.length > 0) {
          liveRoomsPreserved++;
          continue;
        }
        await livekit.deleteRoom(meeting.meeting_code);
      } catch (error) {
        console.error("MeetWave room close failed:", meeting.meeting_code,
          error instanceof Error ? error.message : "unknown");
        failures.push(meeting.meeting_code);
        continue;
      }
    }

    const endedAt = new Date().toISOString();
    const { data: changed, error: endError } = await admin
      .from("mw_meetings")
      .update({ status: "ended", ended_at: endedAt, updated_at: endedAt })
      .eq("id", meeting.id)
      .eq("status", "active")
      .select("id")
      .maybeSingle();

    if (endError) {
      console.error("MeetWave meeting status update failed:", meeting.meeting_code, endError.message);
      failures.push(meeting.meeting_code);
      continue;
    }
    if (!changed) continue;

    const { error: participantEndError } = await admin.from("mw_participants")
      .update({ status: "left", updated_at: endedAt })
      .eq("meeting_id", meeting.id)
      .eq("status", "joined");
    if (participantEndError) failures.push(meeting.meeting_code);

    const { error: auditError } = await admin.from("mw_meeting_audit").insert({
      meeting_id: meeting.id,
      actor_subject: "system:meetwave-cleanup",
      event_type: "meeting.auto_expired",
      details: {
        reason: "no_livekit_participants_and_30_minutes_inactive",
        cleanup_at: endedAt,
      },
    });
    if (auditError) console.error("MeetWave cleanup audit write failed:", meeting.meeting_code);
    ended++;
  }

  return json({
    success: failures.length === 0,
    checked,
    liveRoomsPreserved,
    ended,
    recentlyInactive,
    participantRowsReconciled,
    failures,
    inactivityTimeoutMinutes: 30,
  }, failures.length ? 207 : 200);
});
