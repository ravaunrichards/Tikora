import { assertAdminPermission } from "../core/authorization.mjs";

const METRIC_KEYS = Object.freeze([
  "activeUsers",
  "liveSessions",
  "openReports",
  "pendingAppeals",
  "publishedPosts",
  "pendingVerifications"
]);

/** Return aggregate operational counts only; this API deliberately excludes PII. */
export async function getAdminDashboardSnapshot({ actor, repository, now = () => new Date() }) {
  assertAdminPermission(actor, "admin.dashboard.read");
  if (!repository || typeof repository.getOperationalCounts !== "function") {
    throw new TypeError("repository.getOperationalCounts is required");
  }
  const counts = await repository.getOperationalCounts();
  const metrics = {};
  for (const key of METRIC_KEYS) {
    if (!counts || !Object.prototype.hasOwnProperty.call(counts, key)) {
      throw new TypeError(\`Dashboard metric \${key} is missing from the repository response\`);
    }
    const value = counts[key];
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError(\`Dashboard metric \${key} must be a non-negative safe integer\`);
    }
    metrics[key] = value;
  }
  const generatedAt = now();
  const date = generatedAt instanceof Date ? generatedAt : new Date(generatedAt);
  if (Number.isNaN(date.getTime())) throw new TypeError("Dashboard timestamp is invalid");
  return Object.freeze({ metrics: Object.freeze(metrics), generatedAt: date.toISOString() });
}
