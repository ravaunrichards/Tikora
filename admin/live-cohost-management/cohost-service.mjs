import { assertAdminPermission } from "../core/authorization.mjs";
import { runAuditedAdminAction } from "../core/audit-log.mjs";
import { requireReason, requireText } from "../core/validation.mjs";

export async function getLiveCohostRoster({ actor, sessionId, repository }) {
  assertAdminPermission(actor, "live.read");
  const id = requireText(sessionId, "sessionId", { min: 3, max: 160 });
  if (!repository || typeof repository.getLiveCohostRoster !== "function") {
    throw new TypeError("repository.getLiveCohostRoster is required");
  }
  return repository.getLiveCohostRoster(id);
}

/** Remove a co-host only; the room host cannot be removed by this operation. */
export async function removeLiveCohost({
  actor, sessionId, cohostUserId, reason, repository, auditSink, requestId, now = () => new Date()
}) {
  const id = requireText(sessionId, "sessionId", { min: 3, max: 160 });
  const userId = requireText(cohostUserId, "cohostUserId", { min: 3, max: 160 });
  const safeReason = requireReason(reason);
  if (!repository || typeof repository.getParticipant !== "function" || typeof repository.removeCohost !== "function") {
    throw new TypeError("repository.getParticipant and repository.removeCohost are required");
  }
  return runAuditedAdminAction({
    actor,
    permission: "live.moderate",
    action: "live.cohost.remove",
    requestId,
    auditSink,
    targetType: "live_session_participant",
    targetId: userId,
    reason: safeReason,
    metadata: { sessionId: id },
    now,
    execute: async () => {
      const participant = await repository.getParticipant(id, userId);
      if (!participant || participant.status !== "active") {
        const error = new Error("Active LIVE participant not found");
        error.code = "ADMIN_TARGET_NOT_FOUND";
        throw error;
      }
      if (participant.role !== "cohost") {
        throw new Error("This operation may remove co-hosts only; it cannot remove the room host or viewers");
      }
      return repository.removeCohost(id, userId, { removedBy: actor.id, reason: safeReason });
    }
  });
}
