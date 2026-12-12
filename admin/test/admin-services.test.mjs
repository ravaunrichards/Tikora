import test from "node:test";
import assert from "node:assert/strict";
import { getAdminDashboardSnapshot } from "../dashboard/dashboard.mjs";
import { removeLiveCohost } from "../live-cohost-management/cohost-service.mjs";
import { resolveContentReport } from "../moderation/review-queue.mjs";
import { setAccountStatus } from "../users/account-management.mjs";

const actor = (roles = ["platform_owner"], overrides = {}) => ({
  id: "staff-user-01", accountStatus: "active", roles, ...overrides
});
const audit = () => {
  const events = [];
  return { events, append: async event => { events.push(event); } };
};
const counts = {
  activeUsers: 120, liveSessions: 4, openReports: 9,
  pendingAppeals: 2, publishedPosts: 850, pendingVerifications: 6
};

test("dashboard returns bounded aggregate metrics without user records", async () => {
  const snapshot = await getAdminDashboardSnapshot({
    actor: actor(["analytics_admin"]),
    repository: { getOperationalCounts: async () => counts },
    now: () => new Date("2026-12-12T12:00:00.000Z")
  });
  assert.deepEqual(snapshot.metrics, counts);
  assert.equal(snapshot.generatedAt, "2026-12-12T12:00:00.000Z");
  assert.equal(Object.isFrozen(snapshot.metrics), true);
});

test("dashboard rejects non-admin actors and invalid metric responses", async () => {
  await assert.rejects(() => getAdminDashboardSnapshot({
    actor: actor([]), repository: { getOperationalCounts: async () => counts }
  }), { code: "ADMIN_PERMISSION_DENIED" });
  await assert.rejects(() => getAdminDashboardSnapshot({
    actor: actor(), repository: { getOperationalCounts: async () => ({ activeUsers: -1 }) }
  }), /non-negative safe integer/);
});

test("account status changes use an audited repository update", async () => {
  const store = audit();
  let update;
  const result = await setAccountStatus({
    actor: actor(["trust_safety_admin"]), userId: "target-user-22", status: "suspended",
    reason: "Confirmed coordinated policy abuse", requestId: "req-user-1", auditSink: store,
    repository: {
      findProfileById: async id => ({ id, account_status: "active", adminRoles: [] }),
      setAccountStatus: async (id, status, metadata) => { update = { id, status, metadata }; return { id, account_status: status }; }
    }
  });
  assert.deepEqual(result, { id: "target-user-22", account_status: "suspended" });
  assert.equal(update.metadata.changedBy, "staff-user-01");
  assert.deepEqual(store.events.map(event => event.outcome), ["started", "succeeded"]);
});

test("account status service prevents self-restriction and protects platform owners", async () => {
  const store = audit();
  let writes = 0;
  const repository = {
    findProfileById: async id => ({ id, adminRoles: ["platform_owner"] }),
    setAccountStatus: async () => { writes += 1; }
  };
  await assert.rejects(() => setAccountStatus({
    actor: actor(["trust_safety_admin"]), userId: "staff-user-01", status: "suspended",
    reason: "Self action must be blocked", requestId: "req-user-2", auditSink: store, repository
  }), /cannot restrict their own/);
  await assert.rejects(() => setAccountStatus({
    actor: actor(["trust_safety_admin"]), userId: "owner-user-99", status: "banned",
    reason: "Review indicates abuse", requestId: "req-user-3", auditSink: store, repository
  }), { code: "ADMIN_PROTECTED_ACCOUNT" });
  assert.equal(writes, 0);
});

test("report resolution delegates target mutation and report status atomically", async () => {
  const store = audit();
  let resolution;
  const result = await resolveContentReport({
    actor: actor(["moderator"]), reportId: "report-001", decision: "remove_content",
    reason: "Content violates the published safety policy", requestId: "req-report-1", auditSink: store,
    repository: {
      findReportById: async id => ({ id, target_type: "post", target_id: "post-001", status: "open" }),
      resolveReport: async input => { resolution = input; return { id: input.report.id, status: "actioned" }; }
    },
    now: () => new Date("2026-12-12T12:00:00.000Z")
  });
  assert.equal(result.status, "actioned");
  assert.equal(resolution.decision, "remove_content");
  assert.equal(resolution.reviewedBy, "staff-user-01");
  assert.deepEqual(store.events.map(event => event.outcome), ["started", "succeeded"]);
});

test("report resolution rejects decision and target type mismatches", async () => {
  const common = {
    actor: actor(["moderator"]), reportId: "report-002", reason: "This action needs an evidence-based review",
    requestId: "req-report-2", auditSink: audit(),
    repository: {
      findReportById: async () => ({ id: "report-002", target_type: "profile", target_id: "user-2", status: "open" }),
      resolveReport: async () => { throw new Error("Must not be called"); }
    }
  };
  await assert.rejects(() => resolveContentReport({ ...common, decision: "remove_content" }), /only valid for post and comment/);
});

test("co-host removal checks the participant role before removing", async () => {
  const store = audit();
  let removed = false;
  const repository = {
    getParticipant: async () => ({ role: "cohost", status: "active" }),
    removeCohost: async () => { removed = true; return { removed: true }; }
  };
  const result = await removeLiveCohost({
    actor: actor(["moderator"]), sessionId: "live-session-1", cohostUserId: "creator-4",
    reason: "Participant violated LIVE safety rules", requestId: "req-live-1", auditSink: store, repository
  });
  assert.deepEqual(result, { removed: true });
  assert.equal(removed, true);
  assert.deepEqual(store.events.map(event => event.outcome), ["started", "succeeded"]);
});

test("co-host removal cannot remove the room host", async () => {
  const store = audit();
  let removed = false;
  await assert.rejects(() => removeLiveCohost({
    actor: actor(["moderator"]), sessionId: "live-session-1", cohostUserId: "host-1",
    reason: "Host must not be removed by co-host moderation", requestId: "req-live-2", auditSink: store,
    repository: {
      getParticipant: async () => ({ role: "host", status: "active" }),
      removeCohost: async () => { removed = true; }
    }
  }), /co-hosts only/);
  assert.equal(removed, false);
});
