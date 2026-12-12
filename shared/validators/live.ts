import type { LiveBroadcastMode, LiveCoHostLayout, LiveParticipantRole, LiveVisibility } from "../types/live.js";

const layouts: Record<LiveCoHostLayout, number> = {
  grid_2: 2,
  grid_3: 3,
  grid_4: 4,
  versus_1v1: 2,
  versus_2v2: 4
};

export function isLiveBroadcastMode(value: unknown): value is LiveBroadcastMode {
  return value === "video_audio" || value === "audio_only" || value === "gaming";
}

export function isLiveVisibility(value: unknown): value is LiveVisibility {
  return value === "public" || value === "followers" || value === "subscribers" || value === "private";
}

export function isLiveCoHostLayout(value: unknown): value is LiveCoHostLayout {
  return typeof value === "string" && Object.hasOwn(layouts, value);
}

export function liveCoHostCountRequired(layout: LiveCoHostLayout): number {
  return layouts[layout];
}

export function canPublishLiveMedia(role: LiveParticipantRole): boolean {
  return role === "host" || role === "cohost" || role === "guest";
}

export function validateLiveSessionDraft(input: {
  title: string;
  description?: string;
  mode: LiveBroadcastMode;
  visibility: LiveVisibility;
  gameTitle?: string;
  maxCoHosts: number;
}): void {
  const title = input.title.trim();
  const description = input.description?.trim() ?? "";
  const gameTitle = input.gameTitle?.trim() ?? "";
  if (title.length < 1 || title.length > 120) throw new Error("LIVE title must be 1–120 characters");
  if (description.length > 1000) throw new Error("LIVE description must be 1,000 characters or fewer");
  if (!Number.isInteger(input.maxCoHosts) || input.maxCoHosts < 0 || input.maxCoHosts > 3) {
    throw new Error("Co-host capacity must be an integer between 0 and 3");
  }
  if (input.mode === "gaming" && (gameTitle.length < 1 || gameTitle.length > 100)) {
    throw new Error("Gaming LIVE requires a game title between 1 and 100 characters");
  }
}
