import type { LiveParticipantRole, LiveVisibility } from "../../shared/types/live.js";

export interface LiveJoinContext {
  accountStatus: string | null;
  sessionStatus: string | null;
  visibility: LiveVisibility;
  role: LiveParticipantRole;
  isHost: boolean;
  isActiveParticipant: boolean;
  isFollower: boolean;
  isBlocked: boolean;
  allowCoHost: boolean;
  allowMultiGuest: boolean;
}

export type LiveJoinDecision =
  | { allowed: true; canPublish: boolean; role: LiveParticipantRole }
  | { allowed: false; reason: string };

export function authorizeLiveJoin(context: LiveJoinContext): LiveJoinDecision {
  if (context.accountStatus !== "active") {
    return { allowed: false, reason: "This account cannot join LIVE sessions" };
  }
  if (context.role === "host" && !context.isHost) {
    return { allowed: false, reason: "Only the LIVE owner can use the host role" };
  }
  if (context.sessionStatus !== "live") {
    return { allowed: false, reason: "LIVE session is not active" };
  }
  if (context.isBlocked) {
    return { allowed: false, reason: "This LIVE is unavailable due to account safety settings" };
  }
  if (context.role === "cohost" && !context.allowCoHost) {
    return { allowed: false, reason: "Co-hosting is disabled" };
  }
  if (context.role === "guest" && !context.allowMultiGuest) {
    return { allowed: false, reason: "Multi-guest participation is disabled" };
  }
  if (!context.isHost && !context.isActiveParticipant) {
    if (context.visibility === "private" || context.visibility === "subscribers") {
      return { allowed: false, reason: "This LIVE is not available to your account" };
    }
    if (context.visibility === "followers" && !context.isFollower) {
      return { allowed: false, reason: "Follow the host to watch this LIVE" };
    }
  }
  return {
    allowed: true,
    role: context.role,
    canPublish: context.role === "host" || context.role === "cohost" || context.role === "guest"
  };
}
