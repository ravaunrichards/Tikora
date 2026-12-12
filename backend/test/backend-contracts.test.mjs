import test from "node:test";
import assert from "node:assert/strict";
import { success, failure } from "../models/api.mjs";
import { readBearerToken, requireBearerToken } from "../middleware/authentication.mjs";
import { createRequestContext, jsonResponse } from "../middleware/request-context.mjs";
import { validateUuid, validateText } from "../controllers/validation.mjs";
import { findEdgeRoute } from "../routes/registry.mjs";
import { createEvent } from "../events/envelope.mjs";
import { validateJob } from "../jobs/job-contract.mjs";
import { assertQueueAdapter } from "../queues/queue-adapter.mjs";
import { runJob } from "../workers/worker-contract.mjs";
import { validateSchedule } from "../schedulers/scheduler-contract.mjs";
import { realtimeTopic, isAllowedRealtimeTopic } from "../realtime/topics.mjs";
import { webhookEventKey } from "../webhooks/idempotency.mjs";
import { ServiceError, toPublicError } from "../services/service-error.mjs";

test("API envelope preserves request correlation", () => {
  assert.deepEqual(success({ id: 1 }, "req-1"), { ok: true, data: { id: 1 }, requestId: "req-1" });
  assert.equal(failure("BAD", "No", "req-2").error.code, "BAD");
});

test("bearer parser rejects missing and malformed credentials", () => {
  assert.equal(readBearerToken(new Request("https://example.test")), null);
  assert.equal(requireBearerToken(new Request("https://example.test", { headers: { authorization: "Bearer abc" } })).token, "abc");
  assert.equal(requireBearerToken(new Request("https://example.test")).status, 401);
});

test("request context only reflects explicitly allowed origins", () => {
  const req = new Request("https://example.test", { headers: { origin: "https://evil.test" } });
  const context = createRequestContext(req, { allowedOrigins: ["https://app.tikora.example"] });
  assert.equal(context.origin, null);
  assert.equal(context.corsHeaders["Access-Control-Allow-Origin"], undefined);
  assert.equal(context.corsHeaders["X-Content-Type-Options"], "nosniff");
  assert.equal(jsonResponse({ ok: true }, 200, context).headers.get("x-request-id"), context.requestId);
});

test("request validators enforce UUID and text bounds", () => {
  assert.equal(validateUuid("00000000-0000-4000-8000-000000000000"), true);
  assert.equal(validateUuid("not-a-uuid"), false);
  assert.equal(validateText("  hi ", { min: 1, max: 4 }).value, "hi");
  assert.equal(validateText("too long", { min: 1, max: 4 }).ok, false);
});

test("route registry contains only implemented authenticated endpoints", () => {
  assert.equal(findEdgeRoute("POST", "/functions/v1/livekit-token")?.authentication, "supabase-user");
  assert.equal(findEdgeRoute("DELETE", "/functions/v1/livekit-token"), null);
});

test("event envelopes validate identity and freeze outer event", () => {
  const event = createEvent({ id: "evt-1", name: "live.started", aggregateId: "live-1", data: { title: "Launch" } });
  assert.equal(Object.isFrozen(event), true);
  assert.throws(() => createEvent({ id: "x", name: "BAD", aggregateId: "x" }));
});

test("job validation and worker dispatch are explicit", async () => {
  const job = { id: "job-1", type: "media.transcode", attempt: 0, createdAt: new Date().toISOString(), payload: { mediaId: "m1" } };
  assert.equal(validateJob(job).ok, true);
  const result = await runJob(job, { "media.transcode": async (payload) => assert.equal(payload.mediaId, "m1") });
  assert.equal(result.outcome, "completed");
  assert.equal((await runJob(job, {})).outcome, "unsupported");
});

test("queue adapters must expose durable operation methods", () => {
  assert.throws(() => assertQueueAdapter({ publish() {} }));
  const adapter = { publish() {}, receive() {}, acknowledge() {}, retry() {} };
  assert.equal(assertQueueAdapter(adapter), adapter);
});

test("scheduler, realtime and webhook contracts reject malformed identifiers", () => {
  assert.equal(validateSchedule({ name: "cleanup-old-media", cron: "0 2 * * *" }).timezone, "UTC");
  assert.throws(() => validateSchedule({ name: "bad", cron: "daily" }));
  const topic = realtimeTopic("live", "00000000-0000-4000-8000-000000000000");
  assert.equal(isAllowedRealtimeTopic(topic), true);
  assert.equal(isAllowedRealtimeTopic("admin:root"), false);
  assert.equal(webhookEventKey("stripe", "evt_123"), "stripe:evt_123");
  assert.throws(() => webhookEventKey("stripe", ""));
});

test("service errors expose safe public errors", () => {
  const mapped = toPublicError(new ServiceError("NOT_FOUND", "Missing", 404));
  assert.equal(mapped.status, 404);
  assert.equal(mapped.body.code, "NOT_FOUND");
  assert.equal(toPublicError(new Error("secret db details")).body.error, "An unexpected server error occurred.");
});
