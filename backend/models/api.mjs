export function success(data, requestId) {
  return { ok: true, data, ...(requestId ? { requestId } : {}) };
}

export function failure(code, message, requestId, details) {
  return {
    ok: false,
    error: { code, message, ...(details ? { details } : {}) },
    ...(requestId ? { requestId } : {}),
  };
}

export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
