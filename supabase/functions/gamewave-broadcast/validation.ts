export type BroadcastAction = "prepare" | "status" | "end" | "join" | "remove_participant" | "sync_member_permissions";
export type MediaPermissionFlags = {
  allow_camera?: boolean;
  allow_microphone?: boolean;
  allow_screen_share?: boolean;
};

export const HOST_PUBLISH_SOURCES = ["camera", "microphone", "screen_share", "screen_share_audio"] as const;

export function allowedPublishSources(role: string | undefined, permissions: MediaPermissionFlags | null): string[] {
  if (role === "host") return [...HOST_PUBLISH_SOURCES];
  if (role !== "player" && role !== "spectator") return [];
  const sources: string[] = [];
  if (permissions?.allow_camera === true) sources.push("camera");
  if (permissions?.allow_microphone === true) sources.push("microphone");
  if (permissions?.allow_screen_share === true) sources.push("screen_share", "screen_share_audio");
  return sources;
}

export function canSubmitGameInput(role: string | undefined, allowGameInput: boolean | null | undefined): boolean {
  return role === "host" || (role === "player" && allowGameInput === true);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isBroadcastAction(value: unknown): value is BroadcastAction {
  return value === "prepare" || value === "status" || value === "end" || value === "join" || value === "remove_participant" || value === "sync_member_permissions";
}

export function isConnectedHost(input: {
  roomHostUserId: string;
  userId: string;
  memberRole: string | undefined;
  memberState: string | undefined;
}): boolean {
  return input.roomHostUserId === input.userId &&
    input.memberRole === "host" &&
    input.memberState === "connected";
}

export function canJoinBroadcast(input: {
  memberRole: string | undefined;
  memberState: string | undefined;
}): boolean {
  return ["host", "player", "spectator"].includes(input.memberRole ?? "") &&
    input.memberState === "connected";
}

export function participantIdentityMatchesUser(identity: string | undefined, userId: string): boolean {
  return typeof identity === "string" && (
    identity === userId || identity.startsWith(userId + "-")
  );
}
