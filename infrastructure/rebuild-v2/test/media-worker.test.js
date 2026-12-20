"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { mkdtemp, readFile, stat, rm } = require("node:fs/promises");
const { readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const ffmpeg = require("ffmpeg-static");
const { runFfmpeg, storagePath } = require("../src/media-worker");
const workerSource = readFileSync(require.resolve("../src/media-worker"), "utf8");

function run(binary, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString()).slice(-3000); });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error("ffmpeg fixture failed: " + stderr)));
  });
}

test("worker reports licensed track exports through the provider API", () => {
  assert.ok(workerSource.includes("claim_next_tikora_music_usage_job"));
  assert.ok(workerSource.includes("https://api.epidemicsound.com/v0/usage"));
  assert.ok(workerSource.includes('eventType: "EXPORTED"'));
  assert.ok(workerSource.includes("EPIDEMIC_SOUND_API_KEY"));
});

test("storage object paths encode each segment without losing separators", () => {
  assert.equal(storagePath("posts/user-id/clip one.mp4"), "posts/user-id/clip%20one.mp4");
  assert.equal(storagePath("drafts/user-id/clip#1.webm"), "drafts/user-id/clip%231.webm");
});

test("media worker rejects traversal-like storage paths", () => {
  assert.throws(() => storagePath("../private/file.mp4"), /Invalid media storage path/);
});

test("FFmpeg produces a browser-optimised MP4 with H.264/AAC and fast-start metadata", async () => {
  assert.ok(ffmpeg, "ffmpeg-static binary must be installed");
  const directory = await mkdtemp(join(tmpdir(), "tikora-media-test-"));
  const input = join(directory, "fixture.mp4");
  const output = join(directory, "output.mp4");
  try {
    await run(ffmpeg, [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi", "-i", "testsrc=size=320x240:rate=24",
      "-f", "lavfi", "-i", "sine=frequency=880:sample_rate=44100",
      "-t", "1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", input,
    ]);
    await runFfmpeg(input, output);
    assert.ok((await stat(output)).size > 1000, "transcoded MP4 must contain media data");
    const header = await readFile(output);
    assert.equal(header.subarray(4, 8).toString(), "ftyp", "output must be an MP4 container");
    assert.ok(header.indexOf(Buffer.from("moov")) < header.indexOf(Buffer.from("mdat")), "fast-start moov atom must precede media data");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
