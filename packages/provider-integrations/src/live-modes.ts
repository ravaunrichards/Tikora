import type { LiveBroadcastMode } from "../../../shared/types/live.ts";
export type { LiveBroadcastMode } from "../../../shared/types/live.ts";

export interface LiveModePolicy {
  mode: LiveBroadcastMode;
  publishCamera: boolean;
  publishMicrophone: boolean;
  publishScreen: boolean;
  allowCameraOverlay: boolean;
  allowCoHost: boolean;
  allowMultiGuest: boolean;
  viewerReceivesAudio: true;
  viewerReceivesVideo: boolean;
  clientCapture: "camera_microphone" | "microphone" | "screen_or_ingress";
}

const policies: Record<LiveBroadcastMode, LiveModePolicy> = {
  video_audio: {
    mode: "video_audio",
    publishCamera: true,
    publishMicrophone: true,
    publishScreen: false,
    allowCameraOverlay: true,
    allowCoHost: true,
    allowMultiGuest: true,
    viewerReceivesAudio: true,
    viewerReceivesVideo: true,
    clientCapture: "camera_microphone"
  },
  audio_only: {
    mode: "audio_only",
    publishCamera: false,
    publishMicrophone: true,
    publishScreen: false,
    allowCameraOverlay: false,
    allowCoHost: true,
    allowMultiGuest: true,
    viewerReceivesAudio: true,
    viewerReceivesVideo: false,
    clientCapture: "microphone"
  },
  gaming: {
    mode: "gaming",
    publishCamera: true,
    publishMicrophone: true,
    publishScreen: true,
    allowCameraOverlay: true,
    allowCoHost: true,
    allowMultiGuest: true,
    viewerReceivesAudio: true,
    viewerReceivesVideo: true,
    clientCapture: "screen_or_ingress"
  }
};

export function getLiveModePolicy(mode: LiveBroadcastMode): LiveModePolicy {
  const policy = policies[mode];
  if (!policy) throw new Error("Unsupported TIKORA LIVE broadcast mode");
  return { ...policy };
}

export function validateLiveModeSelection(input: {
  mode: LiveBroadcastMode;
  role: "host" | "cohost" | "guest" | "moderator" | "viewer";
  requestedCamera?: boolean;
  requestedMicrophone?: boolean;
  requestedScreenShare?: boolean;
}): LiveModePolicy {
  const policy = getLiveModePolicy(input.mode);
  const isPublisher = ["host", "cohost", "guest"].includes(input.role);

  if (!isPublisher && (input.requestedCamera || input.requestedMicrophone || input.requestedScreenShare)) {
    throw new Error("Viewer and moderator roles cannot publish media");
  }
  if (input.requestedCamera && !policy.publishCamera) {
    throw new Error("Camera publishing is disabled for this LIVE mode");
  }
  if (input.requestedMicrophone && !policy.publishMicrophone) {
    throw new Error("Microphone publishing is disabled for this LIVE mode");
  }
  if (input.requestedScreenShare && !policy.publishScreen) {
    throw new Error("Screen sharing is only available in Gaming LIVE");
  }
  return policy;
}
