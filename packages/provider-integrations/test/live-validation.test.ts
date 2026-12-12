import test from "node:test";
import assert from "node:assert/strict";
import {
  canPublishLiveMedia,
  isLiveBroadcastMode,
  isLiveCoHostLayout,
  isLiveVisibility,
  liveCoHostCountRequired,
  validateLiveSessionDraft
} from "../../../shared/validators/live.js";

test("recognizes the supported LIVE broadcast modes", () => {
  assert.equal(isLiveBroadcastMode("video_audio"), true);
  assert.equal(isLiveBroadcastMode("audio_only"), true);
  assert.equal(isLiveBroadcastMode("gaming"), true);
  assert.equal(isLiveBroadcastMode("screen_recording"), false);
});

test("validates LIVE visibility and co-host layout identifiers", () => {
  assert.equal(isLiveVisibility("followers"), true);
  assert.equal(isLiveVisibility("secret"), false);
  assert.equal(isLiveCoHostLayout("versus_2v2"), true);
  assert.equal(isLiveCoHostLayout("six_hosts"), false);
  assert.equal(liveCoHostCountRequired("grid_3"), 3);
});

test("only host, co-host and multi-guest roles can publish", () => {
  assert.equal(canPublishLiveMedia("host"), true);
  assert.equal(canPublishLiveMedia("cohost"), true);
  assert.equal(canPublishLiveMedia("guest"), true);
  assert.equal(canPublishLiveMedia("viewer"), false);
  assert.equal(canPublishLiveMedia("moderator"), false);
});

test("validates a gaming LIVE draft", () => {
  assert.doesNotThrow(() => validateLiveSessionDraft({
    title: "Friday tournament",
    description: "Community match",
    mode: "gaming",
    visibility: "public",
    gameTitle: "Rocket League",
    maxCoHosts: 3
  }));
});

test("rejects missing game title and invalid co-host capacity", () => {
  assert.throws(() => validateLiveSessionDraft({
    title: "Gaming",
    mode: "gaming",
    visibility: "public",
    maxCoHosts: 3
  }), /game title/);
  assert.throws(() => validateLiveSessionDraft({
    title: "Gaming",
    mode: "video_audio",
    visibility: "public",
    maxCoHosts: 4
  }), /capacity/);
});
