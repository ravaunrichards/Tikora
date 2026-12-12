import { assertAdminPermission } from "../core/authorization.mjs";
import { runAuditedAdminAction } from "../core/audit-log.mjs";
import { parsePageRequest, requireOneOf, requireReason, requireText } from "../core/validation.mjs";

export const REPORT_DECISIONS = Object.freeze([
  "dismiss",
  "remove_content",
  "limit_content",
  "restore_content",
  "suspend_account",
  "ban_account",
  "end_live_session"
]);

const CONTENT_TYPES = new Set(["post", "comment"]);
const DECISION_PERMISSIONS = Object.freeze({
  dismiss: "reports.resolve",
  remove_content: "content.moderate",
  limit_content: "content.moderate",
  restore_content: "content.moderate",
  suspend_account: "users.restrict",
  ban_account: "users.restrict",
  end_live_session: "live.terminate"
});

export async function listOpenReports({ actor, repository, limit, cursor }) {
  if (!actor || !repository || typeof repository.listOpenReports !== "function") {
    throw new TypeError("actor and repository.listOpenReports are required");
  }
  assertAdminPermission(actor, "reports.read");
  return repository.listOpenReports(parsePageRequest({ limit, cursor }));
}

/**
 * Resolve a report and its target in one repository transaction. The adapter's
 * `resolveReport` method must atomically apply the target change (when any) and
 * set content_reports.status/reviewed_by/reviewed_at.
 */
export async function resolveContentReport({
  actor, reportId, decision, reason, repository, auditSink, requestId, now = () => new Date()
}) {
  const targetReportId = requireText(reportId, "reportId", { min: 3, max: 160 });
  requireOneOf(decision, "decision", REPORT_DECISIONS);
  const safeReason = requireReason(reason);
  if (!repository || typeof repository.findReportById !== "function" || typeof repository.resolveReport !== "function") {
    throw new TypeError("repository.findReportById and transactional repository.resolveReport are required");
  }

  return runAuditedAdminAction({
    actor,
    permission: ["reports.resolve", DECISION_PERMISSIONS[decision]],
    action: "moderation.report.resolve",
    requestId,
    auditSink,
    targetType: "content_report",
    targetId: targetReportId,
    reason: safeReason,
    metadata: { decision },
    now,
    execute: async () => {
      const report = await repository.findReportById(targetReportId);
      if (!report) {
        const error = new Error("Content report not found");
        error.code = "ADMIN_TARGET_NOT_FOUND";
        throw error;
      }
      if (!["open", "reviewing"].includes(report.status)) {
        const error = new Error("This report has already been resolved");
        error.code = "ADMIN_REPORT_ALREADY_RESOLVED";
        throw error;
      }
      if (["remove_content", "limit_content", "restore_content"].includes(decision) && !CONTENT_TYPES.has(report.target_type)) {
        throw new Error("Content visibility decisions are only valid for post and comment reports");
      }
      if (["suspend_account", "ban_account"].includes(decision) && report.target_type !== "profile") {
        throw new Error("Account status decisions are only valid for profile reports");
      }
      if (decision === "end_live_session" && report.target_type !== "live_session") {
        throw new Error("Ending a LIVE session is only valid for LIVE session reports");
      }
      return repository.resolveReport({
        report,
        decision,
        reviewedBy: actor.id,
        reviewedAt: now().toISOString(),
        reason: safeReason
      });
    }
  });
}
