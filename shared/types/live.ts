export type LiveBroadcastMode = "video_audio" | "audio_only" | "gaming";
export type LiveParticipantRole = "host" | "cohost" | "guest" | "moderator" | "viewer";
export type LiveCoHostLayout = "grid_2" | "grid_3" | "grid_4" | "versus_1v1" | "versus_2v2";
export type LiveVisibility = "public" | "followers" | "subscribers" | "private";

export interface LiveCoHostParticipant {
  userId: string;
  displayName: string;
  role: "host" | "cohost";
  isPublishing: boolean;
  teamSide?: "team_a" | "team_b" | null;
}

export interface LiveSessionSummary {
  id: string;
  hostUserId: string;
  title: string;
  roomName: string;
  broadcastMode: LiveBroadcastMode;
  visibility: LiveVisibility;
  status: "scheduled" | "live" | "ended";
  coHostLayout: LiveCoHostLayout;
  maxCoHosts: number;
}
