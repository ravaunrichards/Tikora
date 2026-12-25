export type GameWaveRoomRole = "host" | "player" | "spectator";
export type GameWaveRoomVisibility = "private" | "unlisted" | "public";

export interface CreateRoomInput {
  name: string;
  gameKey: string;
  visibility?: GameWaveRoomVisibility;
  maxPlayers?: number;
  spectatorLimit?: number;
}

export interface GameWaveRpcClient {
  rpc<T = unknown>(functionName: string, args: Record<string, unknown>): Promise<{
    data: T | null;
    error: { message: string; code?: string } | null;
  }>;
}

function requireRoomId(value: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(value)) throw new Error("A valid GameWave room ID is required.");
  return value;
}

function requireData<T>(result: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("GameWave backend returned an empty response.");
  return result.data;
}

export async function createRoom(client: GameWaveRpcClient, input: CreateRoomInput): Promise<string> {
  const name = input.name.trim();
  const gameKey = input.gameKey.trim();
  if (name.length < 1 || name.length > 80) throw new Error("Room names must contain 1–80 characters.");
  if (gameKey.length < 1 || gameKey.length > 80) throw new Error("Game keys must contain 1–80 characters.");
  if (!Number.isInteger(input.maxPlayers ?? 4) || (input.maxPlayers ?? 4) < 1 || (input.maxPlayers ?? 4) > 32) throw new Error("Player limits must be between 1 and 32.");
  if (!Number.isInteger(input.spectatorLimit ?? 20) || (input.spectatorLimit ?? 20) < 0 || (input.spectatorLimit ?? 20) > 200) throw new Error("Spectator limits must be between 0 and 200.");
  const roomId = requireData(await client.rpc<string>("gamewave_create_room", {
    p_name: name,
    p_game_key: gameKey,
    p_visibility: input.visibility ?? "private",
    p_max_players: input.maxPlayers ?? 4,
    p_spectator_limit: input.spectatorLimit ?? 20
  }));
  return roomId;
}

export async function joinPublicRoom(client: GameWaveRpcClient, roomId: string, role: Exclude<GameWaveRoomRole, "host"> = "player"): Promise<void> {
  requireRoomId(roomId);
  const result = await client.rpc<null>("gamewave_join_public_room", { p_room_id: roomId, p_role: role });
  if (result.error) throw new Error(result.error.message);
}

export async function createRoomInvite(
  client: GameWaveRpcClient,
  roomId: string,
  role: Exclude<GameWaveRoomRole, "host"> = "player",
  expiresInSeconds = 3600,
  maxUses = 1
): Promise<string> {
  requireRoomId(roomId);
  if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 60 || expiresInSeconds > 604800) throw new Error("Invite expiry must be between 60 seconds and 7 days.");
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100) throw new Error("Invite use limit must be between 1 and 100.");
  return requireData(await client.rpc<string>("gamewave_create_invite", {
    p_room_id: roomId,
    p_role: role,
    p_expires_in_seconds: expiresInSeconds,
    p_max_uses: maxUses
  }));
}

export async function redeemRoomInvite(client: GameWaveRpcClient, token: string): Promise<string> {
  const normalizedToken = token.trim();
  if (normalizedToken.length < 32 || normalizedToken.length > 128) throw new Error("The invite token is invalid.");
  return requireData(await client.rpc<string>("gamewave_redeem_invite", { p_token: normalizedToken }));
}

export async function startRoomSession(client: GameWaveRpcClient, roomId: string): Promise<string> {
  requireRoomId(roomId);
  return requireData(await client.rpc<string>("gamewave_start_session", { p_room_id: roomId }));
}

export async function setSessionStatus(
  client: GameWaveRpcClient,
  sessionId: string,
  status: "running" | "paused" | "finished" | "aborted"
): Promise<void> {
  requireRoomId(sessionId);
  const result = await client.rpc<null>("gamewave_set_session_status", {
    p_session_id: sessionId,
    p_status: status
  });
  if (result.error) throw new Error(result.error.message);
}

export async function updateRoomPresence(
  client: GameWaveRpcClient,
  roomId: string,
  state: "connected" | "reconnecting" | "disconnected"
): Promise<void> {
  requireRoomId(roomId);
  const result = await client.rpc<null>("gamewave_update_member_presence", {
    p_room_id: roomId,
    p_state: state
  });
  if (result.error) throw new Error(result.error.message);
}

export async function leaveRoom(client: GameWaveRpcClient, roomId: string): Promise<void> {
  requireRoomId(roomId);
  const result = await client.rpc<null>("gamewave_leave_room", { p_room_id: roomId });
  if (result.error) throw new Error(result.error.message);
}
