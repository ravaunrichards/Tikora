import { isRecord } from "../models/api.mjs";

export function parseJsonObject(value) {
  if (!isRecord(value)) return { ok: false, error: "Request body must be a JSON object." };
  return { ok: true, value };
}

export function validateUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function validateText(value, { min = 0, max, field = "value" } = {}) {
  if (typeof value !== "string") return { ok: false, error: `${field} must be text.` };
  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max) {
    return { ok: false, error: `${field} must be between ${min} and ${max} characters.` };
  }
  return { ok: true, value: normalized };
}
