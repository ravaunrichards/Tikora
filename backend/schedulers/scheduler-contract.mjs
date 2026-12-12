export function validateSchedule({ name, cron, timezone = "UTC", enabled = true }) {
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]{2,63}$/.test(name)) throw new TypeError("Schedule name is invalid.");
  if (typeof cron !== "string" || cron.trim().split(/\s+/).length !== 5) throw new TypeError("Schedule must use a five-field cron expression.");
  if (typeof timezone !== "string" || !timezone) throw new TypeError("Timezone is required.");
  if (typeof enabled !== "boolean") throw new TypeError("Enabled must be boolean.");
  return Object.freeze({ name, cron, timezone, enabled });
}
