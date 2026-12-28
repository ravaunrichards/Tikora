export const NEON_DRIFT_WIDTH = 800;
export const NEON_DRIFT_HEIGHT = 450;
export const NEON_DRIFT_PLAYER_Y = 376;
export const NEON_DRIFT_PLAYER_RADIUS = 18;
export const NEON_DRIFT_SCORE_PER_SECOND = 10.8;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const numberOr = (value, fallback) => typeof value === "number" && Number.isFinite(value) ? value : fallback;

function normalizeDifficulty(value) {
  return value === "rookie" || value === "expert" ? value : "standard";
}
function difficultySpeed(value) {
  if (value === "rookie") return 0.82;
  if (value === "expert") return 1.22;
  return 1;
}
function seededUnit(sequence, salt = 0) {
  return ((sequence * 9301 + 49297 + salt * 233) % 233280) / 233280;
}
function collidesWithPlayer(playerX, obstacle) {
  const closestX = clamp(playerX, obstacle.x, obstacle.x + obstacle.width);
  const closestY = clamp(NEON_DRIFT_PLAYER_Y, obstacle.y, obstacle.y + obstacle.height);
  const dx = playerX - closestX;
  const dy = NEON_DRIFT_PLAYER_Y - closestY;
  return dx * dx + dy * dy < NEON_DRIFT_PLAYER_RADIUS * NEON_DRIFT_PLAYER_RADIUS;
}

export function createNeonDriftState(difficulty = "standard") {
  return {
    gameKey: "neon-drift",
    tick: 0,
    elapsedSeconds: 0,
    nextObstacleAt: 0.82,
    spawnSequence: 0,
    difficulty: normalizeDifficulty(difficulty),
    players: {},
    obstacles: [],
    status: "running"
  };
}

export function stepNeonDriftState(previous, userId, direction = 0, deltaSeconds = 1 / 60) {
  if (!previous || previous.gameKey !== "neon-drift" || previous.status !== "running") return previous;
  const dt = clamp(numberOr(deltaSeconds, 0), 0, 0.25);
  const elapsedSeconds = Math.max(0, numberOr(previous.elapsedSeconds, 0) + dt);
  const difficulty = normalizeDifficulty(previous.difficulty);
  const speedMultiplier = difficultySpeed(difficulty);
  const tick = Math.max(0, Math.floor(numberOr(previous.tick, 0))) + 1;

  const obstacles = Array.isArray(previous.obstacles)
    ? previous.obstacles
      .filter(item => item && typeof item === "object" && numberOr(item.y, 0) < NEON_DRIFT_HEIGHT + 70)
      .map(item => ({ ...item, y: numberOr(item.y, 0) + numberOr(item.speed, 180) * dt }))
    : [];
  let spawnSequence = Math.max(0, Math.floor(numberOr(previous.spawnSequence, 0)));
  let nextObstacleAt = Math.max(0.1, numberOr(previous.nextObstacleAt, 0.82));

  while (elapsedSeconds >= nextObstacleAt && spawnSequence < tick + 8) {
    spawnSequence += 1;
    const width = 34 + Math.floor(seededUnit(spawnSequence, 1) * 43);
    const height = 22 + Math.floor(seededUnit(spawnSequence, 2) * 24);
    const x = 18 + Math.floor(seededUnit(spawnSequence, 3) * (NEON_DRIFT_WIDTH - width - 36));
    const speed = (168 + Math.min(210, elapsedSeconds * 4.6)) * speedMultiplier;
    obstacles.push({ id: spawnSequence, x, y: -height - 10, width, height, speed });
    const interval = Math.max(0.44, 0.92 - Math.min(0.38, elapsedSeconds * 0.0022));
    nextObstacleAt += interval;
  }

  const previousPlayers = previous.players && typeof previous.players === "object" && !Array.isArray(previous.players)
    ? previous.players
    : {};
  const players = {};
  for (const [id, original] of Object.entries(previousPlayers)) {
    if (!original || typeof original !== "object") continue;
    const player = { ...original };
    if (player.alive !== false) player.score = Math.max(0, numberOr(player.score, 0) + dt * NEON_DRIFT_SCORE_PER_SECOND);
    players[id] = player;
  }

  const current = players[userId] && typeof players[userId] === "object"
    ? players[userId]
    : {
      x: NEON_DRIFT_WIDTH / 2,
      score: Object.keys(previousPlayers).length === 0 ? elapsedSeconds * NEON_DRIFT_SCORE_PER_SECOND : 0,
      alive: true
    };
  if (current.alive !== false) {
    const input = clamp(numberOr(direction, 0), -1, 1);
    current.x = clamp(numberOr(current.x, NEON_DRIFT_WIDTH / 2) + input * 360 * dt, 28, NEON_DRIFT_WIDTH - 28);
    current.alive = !obstacles.some(obstacle => collidesWithPlayer(current.x, obstacle));
  }
  players[userId] = current;

  const hasActivePlayer = Object.values(players).some(player => player && player.alive !== false);
  return {
    ...previous,
    gameKey: "neon-drift",
    tick,
    elapsedSeconds,
    nextObstacleAt,
    spawnSequence,
    difficulty,
    players,
    obstacles,
    status: hasActivePlayer ? "running" : "finished"
  };
}
