import test from "node:test";
import assert from "node:assert/strict";
import { runAuditedAdminAction } from "../core/audit-log.mjs";
import { resolveContentReport } from "../moderation/review-queue.mjs";

const moderator = { id: "moderator-1", accountStatus: "active", roles: ["moderator"] };
const sink = () => {
  const events = [];
  return { events, append: async event => { events.push(event); } };
};

test("audited action requires every supplied permission", async () => {
  const audit = sink();
  let executed = false;
  await assert.rejects(() => runAuditedAdminAction({
    actor: moderator,
    permission: ["reports.resolve", "users.restrict"],
    action: "moderation.account.ban",
    requestId: "req-permissions-1",
    auditSink: audit,
    execute: async () => { executed = true; }
  }), error => error.code === "ADMIN_PERMISSION_DENIED" && error.permission === "users.restrict");
  assert.equal(executed, false);
  assert.deepEqual(audit.events.map(event => event.outcome), ["denied"]);
});

test("moderators cannot use report resolution to ban an account", async () => {
  const audit = sink();
  let resolved = false;
  await assert.rejects(() => resolveContentReport({
    actor: moderator,
    reportId: "report-ban-1",
    decision: "ban_account",
    reason: "A policy breach was confirmed by the review team",
    requestId: "req-report-ban-1",
    auditSink: audit,
    repository: {
      findReportById: async () => ({ id: "report-ban-1", target_type: "profile", target_id: "creator-1", status: "open" }),
      resolveReport: async () => { resolved = true; }
    }
  }), error => error.code === "ADMIN_PERMISSION_DENIED" && error.permission === "users.restrict");
  assert.equal(resolved, false);
  assert.deepEqual(audit.events.map(event => event.outcome), ["denied"]);
});
