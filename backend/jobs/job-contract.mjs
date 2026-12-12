export function validateJob(job) {
  if (!job || typeof job !== "object" || Array.isArray(job)) return { ok: false, reason: "Job must be an object." };
  if (typeof job.id !== "string" || !job.id) return { ok: false, reason: "Job id is required." };
  if (typeof job.type !== "string" || !/^[a-z][a-z0-9]*(\.[a-z0-9_-]+)+$/.test(job.type)) return { ok: false, reason: "Job type is invalid." };
  if (!Number.isInteger(job.attempt) || job.attempt < 0) return { ok: false, reason: "Job attempt must be a non-negative integer." };
  if (typeof job.createdAt !== "string" || Number.isNaN(Date.parse(job.createdAt))) return { ok: false, reason: "Job createdAt must be an ISO timestamp." };
  return { ok: true };
}
