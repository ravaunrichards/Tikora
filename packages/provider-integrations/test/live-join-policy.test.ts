import test from "node:test";
import assert from "node:assert/strict";
import { authorizeLiveJoin } from "../../../security/live-safety/live-join-policy.js";

const base = {
  accountStatus: "active",
  sessionStatus: "live",
  visibility: "public" as const,
  role: "viewer" as const,
  isHost: false,
  isActiveParticipant: false,
  isFollower: false,
  isBlocked: false,
  allowCoHost: true,
  allowMultiGuest: true
};

test("allows public viewers without publish privileges", () => {
  assert.deepEqual(authorizeLiveJoin(base), { allowed: true, role: "viewer", canPublish: false });
});

test("allows active co-hosts to publish when co-hosting is enabled", () => {
  assert.deepEqual(authorizeLiveJoin({ ...base, role: "cohost", isActiveParticipant: true }), {
    allowed: true, role: "cohost", canPublish: true
  });
});

test("denies banned accounts and ended broadcasts", () => {
  assert.equal(authorizeLiveJoin({ ...base, accountStatus: "banned" }).allowed, false);
  assert.equal(authorizeLiveJoin({ ...base, sessionStatus: "ended" }).allowed, false);
});

test("denies reciprocal block relationships", () => {
  assert.equal(authorizeLiveJoin({ ...base, isBlocked: true }).allowed, false);
});

test("requires a follow for follower-only broadcasts", () => {
  assert.equal(authorizeLiveJoin({ ...base, visibility: "followers" }).allowed, false);
  assert.equal(authorizeLiveJoin({ ...base, visibility: "followers", isFollower: true }).allowed, true);
});

test("denies private and subscriber-only viewers but permits active participants", () => {
  assert.equal(authorizeLiveJoin({ ...base, visibility: "private" }).allowed, false);
  assert.equal(authorizeLiveJoin({ ...base, visibility: "subscribers" }).allowed, false);
  assert.equal(authorizeLiveJoin({ ...base, visibility: "private", role: "cohost", isActiveParticipant: true }).allowed, true);
});

test("enforces separate co-host and multi-guest settings", () => {
  assert.equal(authorizeLiveJoin({ ...base, role: "cohost", isActiveParticipant: true, allowCoHost: false }).allowed, false);
  assert.equal(authorizeLiveJoin({ ...base, role: "guest", isActiveParticipant: true, allowMultiGuest: false }).allowed, false);
});

test("denies a non-owner claiming the host role", () => {
  assert.equal(authorizeLiveJoin({ ...base, role: "host" }).allowed, false);
});
