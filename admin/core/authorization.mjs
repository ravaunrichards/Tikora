/**
 * Server-side authorization primitives for TIKORA administration.
 *
 * IMPORTANT: \`actor.roles\` and \`actor.accountStatus\` must come from a trusted
 * server-side identity/role lookup. Never pass client-supplied metadata here.
 */

export const ADMIN_PERMISSIONS = Object.freeze([
  "admin.dashboard.read",
  "admin.audit.read",
  "users.read",
  "users.restrict",
  "content.read",
  "content.moderate",
  "reports.read",
  "reports.resolve",
  "appeals.read",
  "appeals.resolve",
  "live.read",
  "live.moderate",
  "live.terminate",
  "payments.read",
  "payments.manage",
  "payouts.read",
  "analytics.read",
  "system.read",
  "system.manage",
  "settings.manage",
  "feature-flags.manage",
  "integrations.read",
  "integrations.manage",
  "verification.read",
  "verification.review"
]);

const allPermissions = ADMIN_PERMISSIONS;

export const ADMIN_ROLE_PERMISSIONS = Object.freeze({
  platform_owner: allPermissions,
  super_admin: allPermissions,
  trust_safety_admin: Object.freeze([
    "admin.dashboard.read", "admin.audit.read", "users.read", "users.restrict",
    "content.read", "content.moderate", "reports.read", "reports.resolve",
    "appeals.read", "appeals.resolve", "live.read", "live.moderate",
    "verification.read", "verification.review"
  ]),
  moderator: Object.freeze([
    "admin.dashboard.read", "content.read", "content.moderate", "reports.read",
    "reports.resolve", "appeals.read", "live.read", "live.moderate"
  ]),
  support_agent: Object.freeze([
    "admin.dashboard.read", "users.read", "reports.read", "appeals.read",
    "live.read", "verification.read"
  ]),
  payments_admin: Object.freeze([
    "admin.dashboard.read", "payments.read", "payments.manage", "payouts.read"
  ]),
  analytics_admin: Object.freeze([
    "admin.dashboard.read", "analytics.read"
  ]),
  operations_admin: Object.freeze([
    "admin.dashboard.read", "admin.audit.read", "system.read", "system.manage",
    "settings.manage", "feature-flags.manage", "integrations.read",
    "integrations.manage", "live.read", "live.terminate"
  ])
});

export class AdminAuthorizationError extends Error {
  constructor(permission) {
    super(\`Admin permission required: \${permission}\`);
    this.name = "AdminAuthorizationError";
    this.code = "ADMIN_PERMISSION_DENIED";
    this.permission = permission;
  }
}

/** Fail closed unless a verified, active account has an explicitly granted role. */
export function hasAdminPermission(actor, permission) {
  if (!actor || typeof actor !== "object") return false;
  if (typeof actor.id !== "string" || actor.id.trim().length === 0) return false;
  if (actor.accountStatus !== "active") return false;
  if (!Array.isArray(actor.roles) || typeof permission !== "string") return false;
  if (!ADMIN_PERMISSIONS.includes(permission)) return false;

  return actor.roles.some(role => {
    const granted = ADMIN_ROLE_PERMISSIONS[role];
    return Array.isArray(granted) && granted.includes(permission);
  });
}

export function assertAdminPermission(actor, permission) {
  if (!hasAdminPermission(actor, permission)) {
    throw new AdminAuthorizationError(permission);
  }
  return actor;
}
