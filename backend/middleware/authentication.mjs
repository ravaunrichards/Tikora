export function readBearerToken(request) {
  const value = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+([^\s]+)$/i.exec(value);
  return match?.[1] ?? null;
}

export function requireBearerToken(request) {
  const token = readBearerToken(request);
  return token
    ? { ok: true, token }
    : { ok: false, status: 401, code: "AUTHENTICATION_REQUIRED", message: "A valid bearer token is required." };
}
