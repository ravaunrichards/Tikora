import { AccessToken } from "livekit-server-sdk";
import { config } from "./config.js";

export interface LiveKitJoinOptions {
  identity: string; // Must come from a verified TIKORA session, never directly from request input.
  roomName: string; // Must be authorized by the application before calling this function.
  canPublish: boolean;
  canSubscribe?: boolean;
  ttlSeconds?: number;
}

export async function createLiveKitJoinToken(options: LiveKitJoinOptions): Promise<string> {
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(options.identity)) throw new Error("Invalid participant identity");
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(options.roomName)) throw new Error("Invalid room name");
  const ttl = Math.min(Math.max(options.ttlSeconds ?? 900, 60), 3600);
  const token = new AccessToken(config.livekit.apiKey(), config.livekit.apiSecret(), {
    identity: options.identity,
    ttl
  });
  token.addGrant({
    roomJoin: true,
    room: options.roomName,
    canPublish: options.canPublish,
    canSubscribe: options.canSubscribe ?? true
  });
  return token.toJwt();
}
