"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const port = Number(process.env.PORT || 10000);
const rawApi = String(process.env.API_BASE_URL || "").trim();
const apiBase = rawApi ? (rawApi.startsWith("http://") || rawApi.startsWith("https://") ? rawApi : "https://" + rawApi) : "";
const root = path.resolve(process.cwd(), process.env.FRONTEND_DIST_DIR || "dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm"
};

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url || "/", "http://localhost").pathname;

  if (pathname === "/health" || pathname === "/ready") {
    const ready = Boolean(apiBase && fs.existsSync(path.join(root, "index.html")));
    return send(res, ready ? 200 : 503, { status: ready ? "ok" : "not_ready", service: "tikora-fullstack-v2", apiConfigured: Boolean(apiBase), frontendBuilt: fs.existsSync(path.join(root, "index.html")) });
  }

  if (pathname === "/v1" || pathname.startsWith("/v1/")) {
    if (!apiBase) return send(res, 503, { error: "backend_api_not_configured" });
    try {
      const headers = {};
      for (const key of ["authorization", "content-type", "accept", "x-request-id"]) {
        if (req.headers[key]) headers[key] = req.headers[key];
      }
      const upstream = await fetch(apiBase.replace(/\/+$/, "") + pathname + new URL(req.url, "http://localhost").search, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : req,
        ...( ["GET", "HEAD"].includes(req.method) ? {} : { duplex: "half" }),
        signal: AbortSignal.timeout(25000)
      });
      res.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") || "application/json",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      });
      if (req.method === "HEAD") return res.end();
      const data = Buffer.from(await upstream.arrayBuffer());
      return res.end(data);
    } catch {
      return send(res, 502, { error: "backend_unavailable" });
    }
  }

  if (!["GET", "HEAD"].includes(req.method)) return send(res, 405, { error: "method_not_allowed" });
  const decoded = decodeURIComponent(pathname);
  const candidate = path.resolve(root, "." + decoded);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return send(res, 400, { error: "invalid_path" });

  let file = candidate;
  try {
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(root, "index.html");
    const stat = fs.statSync(file);
    res.writeHead(200, {
      "content-type": mime[path.extname(file).toLowerCase()] || "application/octet-stream",
      "content-length": stat.size,
      "cache-control": file.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin"
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  } catch {
    return send(res, 500, { error: "static_file_read_failed" });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(JSON.stringify({ event: "service_started", service: "tikora-fullstack-v2", port, apiConfigured: Boolean(apiBase) }));
});
server.on("error", error => {
  console.error(JSON.stringify({ event: "service_error", message: error.message }));
  process.exitCode = 1;
});
