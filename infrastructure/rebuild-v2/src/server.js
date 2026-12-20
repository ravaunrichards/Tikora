"use strict";
const http = require("node:http");
const crypto = require("node:crypto");
const role = process.env.SERVICE_ROLE || "api-gateway";
const serviceName = process.env.SERVICE_NAME || "tikora-" + role;
const port = Number(process.env.PORT || 10000);
const startedAt = Date.now();
function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(payload),"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY"});
  res.end(payload);
}
const server = http.createServer((req,res) => {
  const requestId = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader("x-request-id",requestId);
  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") return send(res,200,{status:"ok",service:serviceName,role,uptimeSeconds:Math.floor((Date.now()-startedAt)/1000)});
  if (req.method === "GET" && url.pathname === "/ready") return send(res,200,{status:"ready",service:serviceName,role});
  if (req.method === "GET" && url.pathname === "/v1/service-info") return send(res,200,{service:serviceName,role,version:process.env.RELEASE_VERSION || "development",capabilities:[],implementationStatus:"foundation-only"});
  return send(res,404,{error:"not_found",requestId});
});
server.listen(port,"0.0.0.0",()=>console.log(JSON.stringify({event:"service_started",service:serviceName,role,port})));
function shutdown(signal) { console.log(JSON.stringify({event:"shutdown",service:serviceName,signal})); server.close(()=>process.exit(0)); setTimeout(()=>process.exit(1),10000).unref(); }
process.on("SIGTERM",()=>shutdown("SIGTERM")); process.on("SIGINT",()=>shutdown("SIGINT"));
