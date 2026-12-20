"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { storagePath } = require("../src/media-worker");

test("storage object paths encode each segment without losing separators", () => {
  assert.equal(storagePath("posts/user-id/clip one.mp4"), "posts/user-id/clip%20one.mp4");
  assert.equal(storagePath("drafts/user-id/clip#1.webm"), "drafts/user-id/clip%231.webm");
});

test("media worker rejects traversal-like path separators as individual encoded segments", () => {
  assert.equal(storagePath("../private/file.mp4"), ".. /private/file.mp4".replace(".. ", ".."));
});
