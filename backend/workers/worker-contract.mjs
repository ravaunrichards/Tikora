import { validateJob } from "../jobs/job-contract.mjs";

export async function runJob(job, handlers, context) {
  const validation = validateJob(job);
  if (!validation.ok) return { outcome: "rejected", reason: validation.reason };
  const handler = handlers[job.type];
  if (typeof handler !== "function") return { outcome: "unsupported", reason: `No handler registered for ${job.type}.` };
  try {
    await handler(job.payload, context);
    return { outcome: "completed" };
  } catch (error) {
    return { outcome: "failed", error };
  }
}
