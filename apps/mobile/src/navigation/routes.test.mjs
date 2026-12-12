import test from "node:test";
import assert from "node:assert/strict";
import { mobileRoutes, isMobileRoute } from "./routes.ts";

test("mobile navigation routes are unique", () => {
  assert.equal(new Set(mobileRoutes).size, mobileRoutes.length);
});

test("route guard accepts known routes only", () => {
  assert.equal(isMobileRoute("inbox"), true);
  assert.equal(isMobileRoute("admin-root"), false);
});
