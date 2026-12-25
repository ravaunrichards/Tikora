export type BroadcastAction = "prepare" | "status" | "end" | "join" | "remove_participant";

export function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isBroadcastAction(value: unknown): value is BroadcastAction {
  return value === "prepare" || value === "status" || value === "end" || value === "join" || value === "remove_participant";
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
