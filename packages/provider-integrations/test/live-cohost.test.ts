import test from "node:test";
import assert from "node:assert/strict";
import { validateLiveCoHostLayout } from "../src/live-cohost.js";

const hosts = (count: number) => Array.from({ length: count }, (_, index) => ({
  userId: `host-${index + 1}`,
  displayName: `Host ${index + 1}`,
  role: index === 0 ? "host" as const : "cohost" as const,
  isPublishing: index === 0
}));

test("accepts a two-host split layout", () => {
  assert.equal(validateLiveCoHostLayout("versus_1v1", hosts(2)).requiredHosts, 2);
});

test("accepts a three-host layout", () => {
  assert.equal(validateLiveCoHostLayout("grid_3", hosts(3)).requiredHosts, 3);
});

test("accepts a four-host grid and team battle layout", () => {
  assert.equal(validateLiveCoHostLayout("grid_4", hosts(4)).requiredHosts, 4);
  assert.equal(validateLiveCoHostLayout("versus_2v2", hosts(4)).requiredHosts, 4);
});

test("rejects the wrong number of independent hosts", () => {
  assert.throws(() => validateLiveCoHostLayout("grid_4", hosts(3)), /requires exactly 4/);
});

test("rejects duplicate host identities", () => {
  const duplicate = hosts(2);
  duplicate[1].userId = duplicate[0].userId;
  assert.throws(() => validateLiveCoHostLayout("versus_1v1", duplicate), /only occupy one/);
});

test("rejects viewer roles from co-host tiles", () => {
  const invalid = hosts(2);
  invalid[1].role = "viewer" as never;
  assert.throws(() => validateLiveCoHostLayout("versus_1v1", invalid), /Only the host and co-host/);
});

test("rejects layouts with no active media publisher", () => {
  const silent = hosts(2).map((host) => ({ ...host, isPublishing: false }));
  assert.throws(() => validateLiveCoHostLayout("versus_1v1", silent), /At least one host/);
});
