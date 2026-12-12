const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

export function requireText(value, field, { min = 1, max = 500 } = {}) {
  if (typeof value !== "string") throw new TypeError(\`\${field} must be text\`);
  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max) {
    throw new RangeError(\`\${field} must contain between \${min} and \${max} characters\`);
  }
  return normalized;
}

export function requireReason(value, field = "reason") {
  return requireText(value, field, { min: 10, max: 500 });
}

export function parsePageRequest({ limit = DEFAULT_PAGE_SIZE, cursor = null } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw new RangeError(\`limit must be an integer between 1 and \${MAX_PAGE_SIZE}\`);
  }
  if (cursor !== null && (typeof cursor !== "string" || cursor.length > 2048)) {
    throw new TypeError("cursor must be null or a string no longer than 2048 characters");
  }
  return Object.freeze({ limit, cursor: cursor?.trim() || null });
}

export function requireOneOf(value, field, allowedValues) {
  if (!Array.isArray(allowedValues) || !allowedValues.includes(value)) {
    throw new TypeError(\`\${field} must be one of: \${Array.isArray(allowedValues) ? allowedValues.join(", ") : "the allowed values"}\`);
  }
  return value;
}

export function normalizeSearchQuery(value, { min = 2, max = 100 } = {}) {
  const normalized = requireText(value, "query", { min, max });
  if (/[\u0000-\u001F\u007F]/.test(normalized)) {
    throw new TypeError("query contains unsupported control characters");
  }
  return normalized.replace(/\s+/g, " ");
}
