const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const DEFAULT_ALLOWED_HEADERS = "authorization, apikey, content-type, x-client-info, x-request-id";

export function createRequestContext(request, { allowedOrigins = [] } = {}) {
  const origin = request.headers.get("origin");
  const allowedOrigin = origin && allowedOrigins.includes(origin) ? origin : null;
  const requestId = request.headers.get("x-request-id")?.slice(0, 128) || crypto.randomUUID();

  return {
    requestId,
    origin: allowedOrigin,
    corsHeaders: {
      ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
      "Access-Control-Allow-Headers": DEFAULT_ALLOWED_HEADERS,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
    isPreflight: request.method === "OPTIONS",
    isSafeMethod: SAFE_METHODS.has(request.method),
  };
}

export function jsonResponse(body, status, context) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...context.corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "X-Request-Id": context.requestId,
    },
  });
}
