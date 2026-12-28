import { stepOrbitBreaker, createOrbitBreakerState } from "./src/games/orbit-breaker-core.js";
import { stepNeonDriftState, createNeonDriftState } from "./src/games/neon-drift-core.js";
export function validateStateShape(value: unknown): string | null {
  let visited = 0;
  const forbiddenKeys = new Set(["__proto__", "prototype", "constructor"]);
  const walk = (node: unknown, depth: number): string | null => {
    visited += 1;
    if (visited > 2500) return "state_too_complex";
    if (depth > 12) return "state_too_deep";
    if (node === null || typeof node === "boolean") return null;
    if (typeof node === "number") return Number.isFinite(node) ? null : "invalid_state_number";
    if (typeof node === "string") return node.length <= 4096 ? null : "state_string_too_large";
    if (Array.isArray(node)) {
      if (node.length > 1000) return "state_array_too_large";
      for (const item of node) {
        const error = walk(item, depth + 1);
        if (error) return error;
      }
      return null;
    }
    if (typeof node === "object") {
      const entries = Object.entries(node as Record<string, unknown>);
      if (entries.length > 250) return "state_object_too_large";
      for (const [key, item] of entries) {
        if (forbiddenKeys.has(key)) return "invalid_state_key";
        if (key.length > 128) return "state_key_too_large";
        const error = walk(item, depth + 1);
        if (error) return error;
      }
      return null;
    }
    return "invalid_state_value";
  };
  return walk(value, 0);
}


type JsonRecord = Record<string, unknown>;
function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
export function initialGameState(gameKey: string): JsonRecord | null {
  if (gameKey === "neon-drift") return { ...createNeonDriftState(), lastUpdatedAtMs: 0 } as unknown as JsonRecord;
  if (gameKey === "orbit-breaker") {
    return { ...createOrbitBreakerState() } as unknown as JsonRecord;
  }
  return null;
}
export function advanceAuthoritativeState(gameKey: string, previous: unknown, userId: string, direction: number, nowMs = Date.now()): JsonRecord | null {
  const base = isRecord(previous) ? previous : initialGameState(gameKey);
  if (!base || base.gameKey !== gameKey || base.status !== "running") return null;
  const tick = numberOr(base.tick, 0) + 1;
  if (gameKey === "neon-drift") {
    const existingPlayers = isRecord(base.players) ? base.players : {};
    const existingPlayer = existingPlayers[userId];
    if (isRecord(existingPlayer) && existingPlayer.alive === false) return null;
    const currentTime = numberOr(nowMs, Date.now());
    const lastUpdatedAtMs = numberOr(base.lastUpdatedAtMs, 0);
    const deltaSeconds = lastUpdatedAtMs > 0
      ? clamp((currentTime - lastUpdatedAtMs) / 1000, 0, 0.25)
      : 0.125;
    const next = stepNeonDriftState(base, userId, direction, deltaSeconds);
    return next ? { ...next, tick, lastUpdatedAtMs: currentTime } as unknown as JsonRecord : null;
  }
  if (gameKey === "orbit-breaker") {
    const state = stepOrbitBreaker(base, direction);
    return state ? { ...state, tick } as unknown as JsonRecord : null;
  }
  return null;
}

