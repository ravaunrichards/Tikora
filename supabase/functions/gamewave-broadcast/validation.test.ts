import { allowedPublishSources, canJoinBroadcast, canSubmitGameInput, isBroadcastAction, isConnectedHost, isUuid, participantIdentityMatchesUser } from "./validation.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("accepts canonical UUIDs and rejects malformed identifiers", () => {
  assert(isUuid("8d9a2c8e-2a75-4b40-9f2b-0c6c8c9d1e20"), "canonical UUID should pass");
  assert(!isUuid("8d9a2c8e-2a75-4b40-9f2b"), "truncated UUID should fail");
  assert(!isUuid("../other-room"), "path traversal text should fail");
  assert(!isUuid(null), "null should fail");
});

Deno.test("allows only implemented broadcast lifecycle actions", () => {
  assert(isBroadcastAction("prepare"), "prepare should pass");
  assert(isBroadcastAction("status"), "status should pass");
  assert(isBroadcastAction("end"), "end should pass");
  assert(isBroadcastAction("join"), "join should pass");
  assert(isBroadcastAction("remove_participant"), "remove_participant should pass");
  assert(isBroadcastAction("sync_member_permissions"), "sync_member_permissions should pass");
  assert(!isBroadcastAction("publish"), "unknown publish action must fail closed");
  assert(!isBroadcastAction("delete"), "unknown actions must fail closed");
});

Deno.test("requires the authenticated user to be the connected room host", () => {
  const base = { roomHostUserId: "host-a", userId: "host-a", memberRole: "host", memberState: "connected" };
  assert(isConnectedHost(base), "connected room host should be authorized");
  assert(!isConnectedHost({ ...base, userId: "attacker" }), "another user must be denied");
  assert(!isConnectedHost({ ...base, memberRole: "player" }), "players must be denied");
  assert(!isConnectedHost({ ...base, memberState: "disconnected" }), "disconnected host must be denied");
  assert(!isConnectedHost({ ...base, memberState: "reconnecting" }), "reconnecting host must be denied");
});

Deno.test("allows connected room members to subscribe but never assumes publish rights", () => {
  for (const role of ["host", "player", "spectator"]) {
    assert(canJoinBroadcast({ memberRole: role, memberState: "connected" }), role + " should join");
  }
  assert(!canJoinBroadcast({ memberRole: "player", memberState: "disconnected" }), "disconnected player must be denied");
  assert(!canJoinBroadcast({ memberRole: "outsider", memberState: "connected" }), "non-member must be denied");
  assert(!canJoinBroadcast({ memberRole: undefined, memberState: "connected" }), "missing role must be denied");
});


Deno.test("guest broadcast tokens are restricted to host-granted media sources", () => {
  assert(
    allowedPublishSources("host", null).join(",") === "camera,microphone,screen_share,screen_share_audio",
    "host can publish the composed stream and source media"
  );
  assert(
    allowedPublishSources("player", { allow_camera: true, allow_microphone: false, allow_screen_share: false }).join(",") === "camera",
    "player camera grant must not imply microphone or screen-share access"
  );
  assert(
    allowedPublishSources("player", { allow_camera: false, allow_microphone: true, allow_screen_share: true }).join(",") === "microphone,screen_share,screen_share_audio",
    "screen-share grant includes its audio track but not camera"
  );
  assert(allowedPublishSources("spectator", null).length === 0, "spectators default to subscribe-only");
  assert(allowedPublishSources("outsider", { allow_camera: true }).length === 0, "non-members must never publish");
});

Deno.test("game input is granted only by an explicit host permission", () => {
  assert(canSubmitGameInput("player", true), "a player with an explicit host grant may submit input");
  assert(!canSubmitGameInput("player", false), "a player with a revoked grant is denied");
  assert(!canSubmitGameInput("player", null), "a missing permission row must deny player input");
  assert(!canSubmitGameInput("player", undefined), "an undefined permission must deny player input");
  assert(!canSubmitGameInput("spectator", true), "spectators never receive game input");
  assert(canSubmitGameInput("host", false), "host controls are not subject to guest input grants");
  assert(!canSubmitGameInput("outsider", true), "non-members never receive game input");
});

Deno.test("host permission revocation and removal match every LiveKit session for one user only", () => {
  assert(participantIdentityMatchesUser("user-1", "user-1"), "base participant identity should match");
  assert(participantIdentityMatchesUser("user-1-connection", "user-1"), "native companion identity should match");
  assert(participantIdentityMatchesUser("user-1-native-connection", "user-1"), "additional publisher connection should match");
  assert(!participantIdentityMatchesUser("user-10-connection", "user-1"), "prefix collision must not revoke another user's media");
  assert(!participantIdentityMatchesUser(undefined, "user-1"), "missing identity must not match");
});
