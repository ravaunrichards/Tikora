import { canJoinBroadcast, isBroadcastAction, isConnectedHost, isUuid } from "./validation.ts";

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
