"use strict";
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const { mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const ffmpegPath = require("ffmpeg-static");

const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const pollMs = Math.max(1500, Number(process.env.MEDIA_WORKER_POLL_MS || 4000));
const maxInputBytes = 250 * 1024 * 1024;

function requireConfig() {
  if (!base || !serviceKey || !ffmpegPath) {
    throw new Error("Media worker requires SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and a working ffmpeg-static binary.");
  }
}
function headers(extra = {}) {
  return { apikey: serviceKey, authorization: "Bearer " + serviceKey, ...extra };
}
async function request(path, init = {}) {
  const response = await fetch(base + path, { ...init, headers: headers(init.headers || {}) });
  const text = await response.text();
  if (!response.ok) throw new Error("Supabase request failed (" + response.status + "): " + text.slice(0, 500));
  return text ? JSON.parse(text) : null;
}
function storagePath(path) {
  const segments = String(path).split("/");
  if (!segments.length || segments.some((segment) => !segment || segment === "." || segment === "..")) throw new Error("Invalid media storage path.");
  return segments.map(encodeURIComponent).join("/");
}
async function claim() {
  const rows = await request("/rest/v1/rpc/claim_next_tikora_media_job", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return Array.isArray(rows) ? rows[0] || null : rows || null;
}
async function downloadObject(path, target) {
  const response = await fetch(base + "/storage/v1/object/authenticated/tikora-media/" + storagePath(path), { headers: headers() });
  if (!response.ok) throw new Error("Could not read source media (" + response.status + ").");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxInputBytes) throw new Error("Source media is empty or exceeds the 250 MB processing limit.");
  await writeFile(target, bytes);
}
function runFfmpeg(input, output) {
  return new Promise((resolve, reject) => {
    const args = [
      "-hide_banner", "-y", "-i", input,
      "-map", "0:v:0", "-map", "0:a?",
      "-vf", "scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
      "-max_muxing_queue_size", "1024", output,
    ];
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let diagnostics = "";
    child.stderr.on("data", (chunk) => { diagnostics = (diagnostics + chunk.toString()).slice(-6000); });
    child.on("error", reject);
    child.on("close", (code) => code === 0 ? resolve() : reject(new Error("FFmpeg exited with code " + code + ": " + diagnostics.slice(-1200))));
  });
}
async function uploadObject(path, filePath) {
  const bytes = await readFile(filePath);
  if (!bytes.length || bytes.length > maxInputBytes) throw new Error("Transcoded video is empty or exceeds the storage limit.");
  const response = await fetch(base + "/storage/v1/object/tikora-media/" + storagePath(path), {
    method: "POST",
    headers: headers({ "content-type": "video/mp4", "cache-control": "3600", "x-upsert": "true" }),
    body: bytes,
  });
  if (!response.ok) throw new Error("Processed video upload failed (" + response.status + "): " + (await response.text()).slice(0, 500));
}

async function claimUsage() {
  const rows = await request("/rest/v1/rpc/claim_next_tikora_music_usage_job", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return Array.isArray(rows) ? rows[0] || null : rows || null;
}
async function processUsageJob(job) {
  const apiKey = process.env.EPIDEMIC_SOUND_API_KEY || "";
  try {
    if (!apiKey) throw new Error("EPIDEMIC_SOUND_API_KEY is not configured on the media worker.");
    const response = await fetch("https://api.epidemicsound.com/v0/usage", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: "Bearer " + apiKey,
        "x-partner-user-id": crypto.createHash("sha256").update(job.owner_id).digest("hex"),
      },
      body: JSON.stringify({ eventType: "EXPORTED", platform: job.platform || "OTHER", trackIds: job.track_ids }),
      signal: AbortSignal.timeout(15000),
    });
    const text = await response.text();
    if (!response.ok) throw new Error("Epidemic Sound usage report failed (" + response.status + "): " + text.slice(0, 500));
    await request("/rest/v1/licensed_music_usage_jobs?id=eq." + encodeURIComponent(job.id), {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({ status: "reported", error_message: null, updated_at: new Date().toISOString() }),
    });
    process.stdout.write("Reported licensed music usage for Tikora post " + job.post_id + "\n");
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 1000) : "Licensed music usage reporting failed.";
    await request("/rest/v1/licensed_music_usage_jobs?id=eq." + encodeURIComponent(job.id), {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({ status: Number(job.attempts) >= 5 ? "failed" : "queued", error_message: message, updated_at: new Date().toISOString() }),
    }).catch((updateError) => process.stderr.write("Could not record music report failure: " + updateError.message + "\n"));
    process.stderr.write("Music usage job " + job.id + " failed: " + message + "\n");
  }
}

async function processJob(job) {
  const directory = await mkdtemp(join(tmpdir(), "tikora-media-"));
  const input = join(directory, "source.bin");
  const output = join(directory, "processed.mp4");
  const outputPath = "posts/" + job.owner_id + "/" + job.id + "-processed.mp4";
  try {
    await downloadObject(job.source_path, input);
    await runFfmpeg(input, output);
    await uploadObject(outputPath, output);
    const updated = await request("/rest/v1/posts?id=eq." + encodeURIComponent(job.post_id) + "&author_id=eq." + encodeURIComponent(job.owner_id), {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=representation" },
      body: JSON.stringify({ media_path: outputPath, media_type: "video" }),
    });
    if (!Array.isArray(updated) || !updated.length) throw new Error("Post no longer exists; processed media was not attached.");
    await request("/rest/v1/post_media_items?post_id=eq." + encodeURIComponent(job.post_id) + "&storage_path=eq." + encodeURIComponent(job.source_path), {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({ storage_path: outputPath, mime_type: "video/mp4", size_bytes: (await readFile(output)).length }),
    });
    await request("/rest/v1/media_processing_jobs?id=eq." + encodeURIComponent(job.id), {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({ status: "ready", output_path: outputPath, error_message: null, updated_at: new Date().toISOString() }),
    });
    process.stdout.write("Processed Tikora video job " + job.id + "\n");
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 1000) : "Media processing failed.";
    await request("/rest/v1/media_processing_jobs?id=eq." + encodeURIComponent(job.id), {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({ status: Number(job.attempts) >= 5 ? "failed" : "queued", error_message: message, updated_at: new Date().toISOString() }),
    }).catch((updateError) => process.stderr.write("Could not record media job failure: " + updateError.message + "\n"));
    process.stderr.write("Media job " + job.id + " failed: " + message + "\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
async function main() {
  requireConfig();
  process.stdout.write("Tikora FFmpeg media worker started. Poll interval: " + pollMs + "ms\n");
  for (;;) {
    try {
      const job = await claim();
      if (job) { await processJob(job); continue; }
      const usageJob = await claimUsage();
      if (usageJob) { await processUsageJob(usageJob); continue; }
      await new Promise((resolve) => setTimeout(resolve, pollMs));
    } catch (error) {
      process.stderr.write("Media worker polling error: " + (error instanceof Error ? error.message : String(error)) + "\n");
      await new Promise((resolve) => setTimeout(resolve, Math.max(pollMs, 10000)));
    }
  }
}
if (require.main === module) main().catch((error) => { process.stderr.write(String(error) + "\n"); process.exitCode = 1; });
module.exports = { runFfmpeg, storagePath };
