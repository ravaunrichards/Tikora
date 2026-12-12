import { runAuditedAdminAction } from "../core/audit-log.mjs";
import { requireOneOf, requireReason, requireText } from "../core/validation.mjs";

export const ACCOUNT_STATUSES = Object.freeze(["active", "suspended", "banned", "under_review"]);

/**
 * Change an account status through a server-side repository adapter.
 * The adapter must update only \`profiles.account_status\` and return the new profile.
 */
export async function setAccountStatus({
  actor, userId, status, reason, repository, auditSink, requestId, now = () => new Date()
}) {
  const targetId = requireText(userId, "userId", { min: 3, max: 160 });
  requireOneOf(status, "status", ACCOUNT_STATUSES);
  const safeReason = requireReason(reason);
  if (!repository || typeof repository.findProfileById !== "function" || typeof repository.setAccountStatus !== "function") {
    throw new TypeError("repository.findProfileById and repository.setAccountStatus are required");
  }
  if (actor?.id === targetId && status !== "active") {
    throw new Error("Administrators cannot restrict their own account through this action");
  }

  return runAuditedAdminAction({
    actor,
    permission: "users.restrict",
    action: "users.account_status.set",
    requestId,
    auditSink,
    targetType: "profile",
    targetId,
    reason: safeReason,
    metadata: { accountStatus: status },
    now,
    execute: async () => {
      const profile = await repository.findProfileById(targetId);
      if (!profile) {
        const error = new Error("Account not found");
        error.code = "ADMIN_TARGET_NOT_FOUND";
        throw error;
      }
      if (Array.isArray(profile.adminRoles) && profile.adminRoles.includes("platform_owner") && !actor.roles.includes("platform_owner")) {
        const error = new Error("Only a platform owner may change another platform owner's account status");
        error.code = "ADMIN_PROTECTED_ACCOUNT";
        throw error;
      }
      return repository.setAccountStatus(targetId, status, {
        changedBy: actor.id,
        reason: safeReason
      });
    }
  });
}
