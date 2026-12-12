import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_PERMISSIONS,
  AdminAuthorizationError,
  AdminAuditPersistenceError,
  assertAdminPermission,
  createAdminAuditEvent,
  hasAdminPermission,
  normalizeSearchQuery,
  parsePageRequest,
  recordAdminAuditEvent,
  requireReason,
  requireText,
  runAuditedAdminAction
} from "../core/index.mjs";

const actor = (roles = ["platform_owner"], overrides = {}) => ({
  id: "staff-user-01",
  accountStatus: "active",
  roles,
  ...overrides
});

const sink = () => {
  const events = [];
  return { events, append: async event => { events.push(event); } };
};

test("owner role receives all declared permissions", () => {
  for (const permission of ADMIN_PERMISSIONS) assert.equal(hasAdminPermission(actor(), permission), true);
});

test("authorization fails closed for absent, inactive, and unrecognized actors", () => {
  assert.equal(hasAdminPermission(null, "users.read"), false);
  assert.equal(hasAdminPermission(actor([], { accountStatus: "suspended" }), "users.read"), false);
  assert.equal(hasAdminPermission(actor(["made_up_role"]), "users.read"), false);
  assert.equal(hasAdminPermission(actor(), "unknown.permission"), false);
  assert.equal(hasAdminPermission({ id: "staff-user-01", roles: ["platform_owner"] }, "users.read"), false);
});

test("role separation prevents support and moderator privilege escalation", () => {
  assert.equal(hasAdminPermission(actor(["support_agent"]), "users.read"), true);
  assert.equal(hasAdminPermission(actor(["support_agent"]), "users.restrict"), false);
  assert.equal(hasAdminPermission(actor(["moderator"]), "content.moderate"), true);
  assert.equal(hasAdminPermission(actor(["moderator"]), "payments.manage"), false);
  assert.equal(hasAdminPermission(actor(["payments_admin"]), "payments.manage"), true);
  assert.equal(hasAdminPermission(actor(["payments_admin"]), "content.moderate"), false);
});

test("assertAdminPermission returns actor or throws a typed denial", () => {
  const current = actor(["support_agent"]);
  assert.equal(assertAdminPermission(current, "users.read"), current);
  assert.throws(() => assertAdminPermission(current, "users.restrict"), AdminAuthorizationError);
});

test("audit event validates required fields and freezes nested data", () => {
  const event = createAdminAuditEvent({
    actorId: "staff-user-01", action: "user.restriction.apply", outcome: "started",
    requestId: "req-123", metadata: { targetType: "profile", tags: ["manual", "review"] },
    occurredAt: "2026-12-12T10:00:00.000Z"
  });
  assert.equal(Object.isFrozen(event), true);
  assert.equal(Object.isFrozen(event.metadata), true);
  assert.throws(() => createAdminAuditEvent({ actorId: "", action: "x", outcome: "started", requestId: "r" }), TypeError);
  assert.throws(() => createAdminAuditEvent({ actorId: "a", action: "x", outcome: "unknown", requestId: "r" }), TypeError);
});

test("audit metadata redacts secret-like field names recursively", () => {
  const event = createAdminAuditEvent({
    actorId: "staff-user-01", action: "integration.inspect", outcome: "succeeded", requestId: "req-1",
    metadata: { integration: "livekit", apiToken: "do-not-store", nested: { client_secret: "private", safeCount: 3 } }
  });
  assert.equal(event.metadata.apiToken, "[REDACTED]");
  assert.equal(event.metadata.nested.client_secret, "[REDACTED]");
  assert.equal(event.metadata.nested.safeCount, 3);
});

test("audit recorder requires a persistence adapter and appends the sanitized event", async () => {
  const store = sink();
  const event = await recordAdminAuditEvent(store, {
    actorId: "staff-user-01", action: "admin.test", outcome: "started", requestId: "req-1"
  });
  assert.equal(store.events.length, 1);
  assert.equal(store.events[0], event);
  await assert.rejects(() => recordAdminAuditEvent(null, {}), TypeError);
});

test("audited action persists start and success before returning", async () => {
  const store = sink();
  const value = await runAuditedAdminAction({
    actor: actor(["payments_admin"]), permission: "payments.manage", action: "payment.refund.review",
    requestId: "req-2", auditSink: store, execute: async () => ({ reviewed: true })
  });
  assert.deepEqual(value, { reviewed: true });
  assert.deepEqual(store.events.map(event => event.outcome), ["started", "succeeded"]);
});

test("denied actions are audited and never executed", async () => {
  const store = sink();
  let executed = false;
  await assert.rejects(() => runAuditedAdminAction({
    actor: actor(["support_agent"]), permission: "users.restrict", action: "user.restrict",
    requestId: "req-3", auditSink: store, execute: async () => { executed = true; }
  }), { code: "ADMIN_PERMISSION_DENIED" });
  assert.equal(executed, false);
  assert.deepEqual(store.events.map(event => event.outcome), ["denied"]);
});

test("audit storage failure blocks an action before execution", async () => {
  let executed = false;
  const broken = { append: async () => { throw new Error("storage unavailable"); } };
  await assert.rejects(() => runAuditedAdminAction({
    actor: actor(), permission: "users.restrict", action: "user.restrict", requestId: "req-4",
    auditSink: broken, execute: async () => { executed = true; }
  }), AdminAuditPersistenceError);
  assert.equal(executed, false);
});

test("failed admin action records a failure outcome and rethrows", async () => {
  const store = sink();
  await assert.rejects(() => runAuditedAdminAction({
    actor: actor(), permission: "users.restrict", action: "user.restrict", requestId: "req-5",
    auditSink: store, execute: async () => { throw new Error("database rejected request"); }
  }), /database rejected request/);
  assert.deepEqual(store.events.map(event => event.outcome), ["started", "failed"]);
});

test("success audit failure flags that the operation may already have completed", async () => {
  let call = 0;
  const intermittent = { append: async () => { call += 1; if (call === 2) throw new Error("audit store failed"); } };
  await assert.rejects(() => runAuditedAdminAction({
    actor: actor(), permission: "users.restrict", action: "user.restrict", requestId: "req-6",
    auditSink: intermittent, execute: async () => "completed"
  }), error => error instanceof AdminAuditPersistenceError && error.actionCompleted === true);
});

test("validation helpers enforce bounded input", () => {
  assert.equal(requireText("  hello  ", "label", { min: 2, max: 10 }), "hello");
  assert.equal(requireReason("Reviewed policy violation"), "Reviewed policy violation");
  assert.throws(() => requireReason("short"), RangeError);
  assert.deepEqual(parsePageRequest({ limit: 50, cursor: " next " }), { limit: 50, cursor: "next" });
  assert.throws(() => parsePageRequest({ limit: 101 }), RangeError);
  assert.equal(normalizeSearchQuery("  creator   name "), "creator name");
  assert.throws(() => normalizeSearchQuery("a"), RangeError);
});
