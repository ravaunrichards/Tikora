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
  if (gameKey === "neon-drift") return { gameKey, tick: 0, players: {}, obstacles: [], status: "running" };
  if (gameKey === "orbit-breaker") {
    const bricks = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 10; col++) bricks.push({ id: row * 10 + col, x: 45 + col * 72, y: 55 + row * 28, alive: true });
    }
    return { gameKey, tick: 0, paddleX: 345, ball: { x: 400, y: 390, vx: 3.3, vy: -4 }, bricks, score: 0, lives: 3, status: "running" };
  }
  return null;
}
export function advanceAuthoritativeState(gameKey: string, previous: unknown, userId: string, direction: number): JsonRecord | null {
  const base = isRecord(previous) ? previous : initialGameState(gameKey);
  if (!base || base.gameKey !== gameKey || base.status !== "running") return null;
  const tick = numberOr(base.tick, 0) + 1;
  if (gameKey === "neon-drift") {
    const players = isRecord(base.players) ? { ...base.players } : {};
    const oldPlayer = isRecord(players[userId]) ? players[userId] as JsonRecord : {};
    if (oldPlayer.alive === false) return null;
    const x = clamp(numberOr(oldPlayer.x, 400) + direction * 8, 28, 772);
    const score = numberOr(oldPlayer.score, 0) + 1;
    const obstacles: JsonRecord[] = Array.isArray(base.obstacles)
      ? base.obstacles.filter(isRecord).map(item => ({ ...item, y: numberOr(item.y, 0) + numberOr(item.speed, 3) }))
      : [];
    if (tick % 24 === 0) {
      const seed = (tick * 9301 + 49297) % 233280;
      const obstacleWidth = 34 + (seed % 36);
      obstacles.push({ x: 20 + ((seed * 17) % Math.max(1, 760 - obstacleWidth)), y: -30, width: obstacleWidth, height: 26, speed: 3 + Math.min(5, score / 120) });
    }
    const hit = obstacles.some(item => {
      const ox = numberOr(item.x, 0), oy = numberOr(item.y, -100);
      const ow = numberOr(item.width, 30), oh = numberOr(item.height, 24);
      return x + 22 > ox && x - 22 < ox + ow && 376 + 22 > oy && 376 - 22 < oy + oh;
    });
    players[userId] = { x, score, alive: !hit };
    const hasActivePlayer = Object.values(players).some(player => isRecord(player) && player.alive !== false);
    const next = { gameKey, tick, players, obstacles: obstacles.filter(item => numberOr(item.y, 0) < 500), status: hasActivePlayer ? "running" : "finished" };
    return next;
  }
  if (gameKey === "orbit-breaker") {
    const oldBall = isRecord(base.ball) ? base.ball : { x: 400, y: 390, vx: 3.3, vy: -4 };
    let x = numberOr(oldBall.x, 400), y = numberOr(oldBall.y, 390);
    let vx = numberOr(oldBall.vx, 3.3), vy = numberOr(oldBall.vy, -4);
    const paddleX = clamp(numberOr(base.paddleX, 345) + direction * 14, 0, 690);
    const bricks = Array.isArray(base.bricks) ? base.bricks.filter(isRecord).map(item => ({ ...item })) : [];
    let score = numberOr(base.score, 0), lives = numberOr(base.lives, 3);
    x += vx; y += vy;
    if (x < 9 || x > 791) vx *= -1;
    if (y < 9) vy *= -1;
    if (y + 8 >= 412 && x >= paddleX && x <= paddleX + 110 && vy > 0) {
      vy = -Math.abs(vy);
      vx = ((x - (paddleX + 55)) / 55) * 5;
    }
    const hitIndex = bricks.findIndex(brick => brick.alive !== false &&
      x > numberOr(brick.x, -100) && x < numberOr(brick.x, -100) + 62 &&
      y > numberOr(brick.y, -100) && y < numberOr(brick.y, -100) + 16);
    if (hitIndex >= 0) {
      bricks[hitIndex] = { ...bricks[hitIndex], alive: false };
      vy *= -1;
      score += 10;
    }
    if (y > 462) {
      lives -= 1;
      x = 400; y = 390; vx = 3.3; vy = -4;
    }
    const status = lives <= 0 ? "lost" : bricks.every(brick => brick.alive === false) ? "won" : "running";
    return { gameKey, tick, paddleX, ball: { x, y, vx, vy }, bricks, score, lives, status };
  }
  return null;
}

