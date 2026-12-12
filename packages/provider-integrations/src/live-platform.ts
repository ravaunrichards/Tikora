import { AccessToken, RoomServiceClient, WebhookReceiver } from "livekit-server-sdk";
import { config } from "./config.js";

import type { LiveParticipantRole } from "../../../shared/types/live.js";
export type { LiveParticipantRole } from "../../../shared/types/live.js";

export interface AuthorizedLiveJoin {
  userId: string;
  sessionId: string;
  roomName: string;
  role: LiveParticipantRole;
}

const roomService = () => new RoomServiceClient(
  config.livekit.url(),
  config.livekit.apiKey(),
  config.livekit.apiSecret()
);

function validateRoomName(value: string): void {
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(value)) throw new Error("Invalid LIVE room name");
}

// Call only after the application has loaded the live session from its database,
// authenticated the user, checked bans/blocks, and reserved the requested role/slot.
export async function issueLiveParticipantToken(
  join: AuthorizedLiveJoin,
  authorize: (join: AuthorizedLiveJoin) => Promise<boolean>
): Promise<{ serverUrl: string; token: string; role: LiveParticipantRole }> {
  if (!join.userId || !join.sessionId) throw new Error("Missing authenticated user or LIVE session");
  validateRoomName(join.roomName);
  if (!await authorize(join)) throw new Error("Not authorized to join this LIVE session");

  const canPublish = ["host", "cohost", "guest"].includes(join.role);
  const token = new AccessToken(config.livekit.apiKey(), config.livekit.apiSecret(), {
    identity: join.userId,
    ttl: 900
  });
  token.addGrant({
    roomJoin: true,
    room: join.roomName,
    canPublish,
    canPublishData: true,
    canSubscribe: true
  });

  return { serverUrl: config.livekit.url(), token: await token.toJwt(), role: join.role };
}

// A single LiveKit room is used per broadcast. Co-hosts are independent publishers
// in that room; the client renders a 2/3/4-host layout. Multi-guest participants
// remain a separate role and are not silently promoted to co-hosts.
export async function createLiveSessionRoom(input: {
  roomName: string;
  title: string;
  maxParticipants?: number;
}): Promise<{ sid: string; name: string }> {
  validateRoomName(input.roomName);
  const title = input.title.trim();
  if (!title || title.length > 120) throw new Error("LIVE title must be 1-120 characters");
  const maxParticipants = Math.min(Math.max(input.maxParticipants ?? 10000, 4), 10000);
  const room = await roomService().createRoom({
    name: input.roomName,
    emptyTimeout: 60,
    departureTimeout: 30,
    maxParticipants,
    metadata: JSON.stringify({ product: "TIKORA", feature: "LIVE", title })
  });
  return { sid: room.sid, name: room.name };
}

export async function endLiveSessionRoom(roomName: string): Promise<void> {
  validateRoomName(roomName);
  await roomService().deleteRoom(roomName);
}

export async function removeLiveParticipant(roomName: string, userId: string): Promise<void> {
  validateRoomName(roomName);
  if (!userId) throw new Error("Missing participant identity");
  await roomService().removeParticipant(roomName, userId);
}

export async function listLiveRoomParticipants(roomName: string) {
  validateRoomName(roomName);
  return roomService().listParticipants(roomName);
}

// The HTTP adapter must pass the untouched raw request body and Authorization header.
export async function verifyLiveKitWebhook(rawBody: string | Buffer, authorization: string) {
  const receiver = new WebhookReceiver(config.livekit.apiKey(), config.livekit.apiSecret());
  const body = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
  return receiver.receive(body, authorization);
}
