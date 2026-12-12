import { hasAdminPermission } from "./authorization.mjs";

const OUTCOMES = new Set(["started", "succeeded", "failed", "denied"]);
const SENSITIVE_KEY = /(password|passwd|token|secret|authorization|cookie|private.?key|client.?secret|api.?key|access.?key|refresh.?token)/i;
const MAX_DEPTH = 6;
const MAX_ARRAY_ITEMS = 30;
const MAX_OBJECT_KEYS = 50;
const MAX_STRING_LENGTH = 1000;

export class AdminAuditPersistenceError extends Error {
  constructor(message, options = {}) {
    super(message, options);
    this.name = "AdminAuditPersistenceError";
    this.code = "ADMIN_AUDIT_PERSISTENCE_FAILED";
    this.actionCompleted = options.actionCompleted === true;
  }
}

function sanitize(value, key, seen, depth) {
  if (key && SENSITIVE_KEY.test(key)) return "[REDACTED]";
  if (value === null || value === undefined || typeof value === "boolean" || typeof value === "number") return value ?? null;
  if (typeof value === "string") return value.slice(0, MAX_STRING_LENGTH);
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object") return `[UNSUPPORTED:${typeof value}]`;
  if (depth >= MAX_DEPTH) return "[MAX_DEPTH]";
  if (seen.has(value)) return "[CIRCULAR]";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();

  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.slice(0, MAX_ARRAY_ITEMS).map(item => sanitize(item, "", seen, depth + 1));
  } else {
    result = {};
    for (const [childKey, childValue] of Object.entries(value).slice(0, MAX_OBJECT_KEYS)) {
      result[childKey] = sanitize(childValue, childKey, seen, depth + 1);
    }
  }
  seen.delete(value);
  return result;
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const nested of Object.values(value)) deepFreeze(nested);
  return value;
}

export function createAdminAuditEvent({
  actorId,
  action,
  outcome,
  requestId,
  targetType = null,
  targetId = null,
  reason = null,
  metadata = {},
  occurredAt = new Date()
}) {
  for (const [name, value] of Object.entries({ actorId, action, requestId })) {
    if (typeof value !== "string" || value.trim().length === 0) {
      throw new TypeError(`${name} must be a non-empty string`);
    }
  }
  if (!OUTCOMES.has(outcome)) throw new TypeError(`Unsupported audit outcome: ${outcome}`);
  if (reason !== null && (typeof reason !== "string" || reason.length > 500)) {
    throw new TypeError("reason must be a string of at most 500 characters");
  }
  const date = occurredAt instanceof Date ? occurredAt : new Date(occurredAt);
  if (Number.isNaN(date.getTime())) throw new TypeError("occurredAt must be a valid date");

  const safeMetadata = sanitize(metadata, "metadata", new WeakSet(), 0);
  return deepFreeze({
    actorId: actorId.trim(),
    action: action.trim(),
    outcome,
    requestId: requestId.trim(),
    targetType: typeof targetType === "string" ? targetType.slice(0, 80) : null,
    targetId: typeof targetId === "string" ? targetId.slice(0, 160) : null,
    reason: reason === null ? null : reason.slice(0, 500),
    metadata: safeMetadata && typeof safeMetadata === "object" ? safeMetadata : {},
    occurredAt: date.toISOString()
  });
}

/**
 * Append one event to an append-only persistence adapter.
 * The adapter must reject UPDATE/DELETE semantics and persist server-side.
 */
export async function recordAdminAuditEvent(auditSink, eventInput) {
  if (!auditSink || typeof auditSink.append !== "function") {
    throw new TypeError("auditSink.append(event) is required");
  }
  const event = createAdminAuditEvent(eventInput);
  try {
    await auditSink.append(event);
  } catch (cause) {
    throw new AdminAuditPersistenceError("Unable to persist the TIKORA admin audit event", { cause });
  }
  return event;
}

/**
 * Authorize, persist a start event, execute, then persist the outcome.
 * An unavailable audit sink blocks the action before it starts. If the final
 * success event cannot be written, the error explicitly states that the action
 * may already have completed and must be reconciled before retrying.
 */
export async function runAuditedAdminAction({
  actor,
  permission,
  action,
  requestId,
  auditSink,
  execute,
  targetType = null,
  targetId = null,
  reason = null,
  metadata = {},
  now = () => new Date()
}) {
  if (typeof execute !== "function") throw new TypeError("execute must be a function");
  if (!actor || typeof actor.id !== "string" || !actor.id.trim()) {
    throw new TypeError("A verified actor id is required");
  }

  const requiredPermissions = Array.isArray(permission) ? permission : [permission];
  if (!requiredPermissions.length || requiredPermissions.some(item => typeof item !== "string" || !item.trim())) {
    throw new TypeError("permission must be a non-empty permission string or array");
  }
  const missingPermission = requiredPermissions.find(item => !hasAdminPermission(actor, item));
  const allowed = missingPermission === undefined;
  const base = { actorId: actor.id, action, requestId, targetType, targetId, reason, metadata };
  if (!allowed) {
    await recordAdminAuditEvent(auditSink, { ...base, outcome: "denied", metadata: { ...metadata, requiredPermissions }, occurredAt: now() });
    const error = new Error(`Admin permission required: ${missingPermission}`);
    error.name = "AdminAuthorizationError";
    error.code = "ADMIN_PERMISSION_DENIED";
    error.permission = missingPermission;
    throw error;
  }

  await recordAdminAuditEvent(auditSink, { ...base, outcome: "started", occurredAt: now() });

  let result;
  try {
    result = await execute();
  } catch (actionError) {
    try {
      await recordAdminAuditEvent(auditSink, {
        ...base,
        outcome: "failed",
        metadata: { ...metadata, errorName: actionError?.name ?? "Error" },
        occurredAt: now()
      });
    } catch (auditError) {
      throw new AggregateError([actionError, auditError], "Admin action failed and its failure audit could not be persisted");
    }
    throw actionError;
  }

  try {
    await recordAdminAuditEvent(auditSink, { ...base, outcome: "succeeded", occurredAt: now() });
  } catch (cause) {
    throw new AdminAuditPersistenceError(
      "The admin action executed, but its success audit could not be persisted; reconcile before retrying",
      { cause, actionCompleted: true }
    );
  }
  return result;
}
