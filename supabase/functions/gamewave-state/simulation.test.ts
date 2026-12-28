import { advanceAuthoritativeState, initialGameState, validateStateShape } from "./simulation.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("Neon Drift applies time-based player input and survival score on the server", () => {
  const first = advanceAuthoritativeState("neon-drift", null, "player-a", 1, 1000);
  assert(first !== null, "expected a simulated state");
  const players = first.players as Record<string, { x: number; score: number; alive: boolean }>;
  assert(first.tick === 1, "tick should advance");
  assert(Math.abs(players["player-a"].x - 445) < 0.01, "right input should move the player at a time-based speed");
  assert(Math.abs(players["player-a"].score - 1.35) < 0.01, "server should award survival score based on elapsed time");
  const second = advanceAuthoritativeState("neon-drift", first, "player-a", 0, 1125);
  assert(second !== null, "second server frame should advance");
  const secondPlayers = second.players as Record<string, { score: number }>;
  assert(Math.abs(secondPlayers["player-a"].score - 2.7) < 0.02, "elapsed server time should drive score consistently");
});

Deno.test("Neon Drift spawns repeatable obstacles from elapsed server time", () => {
  let state = initialGameState("neon-drift");
  let comparison = initialGameState("neon-drift");
  assert(state !== null && comparison !== null, "Neon Drift should have an initial state");
  for (let tick = 0; tick < 24; tick++) {
    const timestamp = 1000 + (tick + 1) * 125;
    state = advanceAuthoritativeState("neon-drift", state, "player-a", 0, timestamp);
    comparison = advanceAuthoritativeState("neon-drift", comparison, "player-a", 0, timestamp);
    assert(state !== null && comparison !== null, "simulation should remain active during obstacle spawns");
  }
  const obstacles = state.obstacles as Array<{ id: number; x: number; speed: number }>;
  const comparisonObstacles = comparison.obstacles as Array<{ id: number; x: number; speed: number }>;
  assert(state.tick === 24, "tick should reach 24");
  assert(obstacles.length >= 2, "obstacles should spawn according to elapsed time");
  assert(JSON.stringify(obstacles) === JSON.stringify(comparisonObstacles), "the same input/time sequence must produce identical obstacles");
});

Deno.test("Neon Drift eliminates only the player who collides", () => {
  const previous = {
    gameKey: "neon-drift",
    tick: 0,
    players: {
      "player-a": { x: 400, score: 10, alive: true },
      "player-b": { x: 200, score: 10, alive: true }
    },
    obstacles: [{ x: 380, y: 370, width: 50, height: 30, speed: 3 }],
    status: "running"
  };
  const next = advanceAuthoritativeState("neon-drift", previous, "player-a", 0, 1000);
  assert(next !== null, "shared session should remain active");
  const players = next.players as Record<string, { alive: boolean }>;
  assert(players["player-a"].alive === false, "colliding player should be eliminated");
  assert(players["player-b"].alive === true, "other player should remain alive");
  assert(next.status === "running", "session should continue while another player is alive");
});

Deno.test("Orbit Breaker applies paddle input and advances the ball", () => {
  const initial = initialGameState("orbit-breaker");
  assert(initial !== null, "Orbit Breaker should have an initial state");
  const next = advanceAuthoritativeState("orbit-breaker", initial, "player-a", 1);
  assert(next !== null, "expected a simulated state");
  const ball = next.ball as { x: number; y: number };
  assert(next.tick === 1, "tick should advance");
  assert(next.paddleX === 359, "right input should move the paddle");
  assert(ball.x > 400 && ball.y < 390, "server should advance the ball");
});

Deno.test("Orbit Breaker resolves brick collisions and scoring", () => {
  const initial = initialGameState("orbit-breaker");
  assert(initial !== null, "Orbit Breaker should have an initial state");
  initial.ball = { x: 60, y: 80, vx: 0, vy: -10 };
  const next = advanceAuthoritativeState("orbit-breaker", initial, "player-a", 0);
  assert(next !== null, "expected a simulated state");
  const bricks = next.bricks as Array<{ alive: boolean }>;
  assert(bricks[0].alive === false, "first brick should be destroyed");
  assert(next.score === 10, "server should award ten points");
});

Deno.test("unsupported game keys and malformed state are rejected", () => {
  assert(initialGameState("unknown-game") === null, "unsupported game should not initialize");
  assert(advanceAuthoritativeState("unknown-game", null, "player-a", 0) === null, "unsupported game should not advance");
  const unsafe = JSON.parse('{"__proto__":{"polluted":true}}');
  assert(validateStateShape(unsafe) === "invalid_state_key", "prototype keys must be rejected");
});


Deno.test("Orbit Breaker keeps the ball inside the side wall and bounces it back", () => {
  const initial = initialGameState("orbit-breaker");
  assert(initial !== null, "Orbit Breaker should initialize");
  initial.ball = { x: 4, y: 200, vx: -5, vy: 1, radius: 8 };
  const next = advanceAuthoritativeState("orbit-breaker", initial, "player-a", 0);
  assert(next !== null, "wall collision should remain playable");
  const ball = next.ball as { x: number; vx: number };
  assert(ball.x === 8, "ball should be clamped to the left wall");
  assert(ball.vx > 0, "ball should rebound to the right");
});

Deno.test("Orbit Breaker returns the ball after a missed paddle and consumes one life", () => {
  const initial = initialGameState("orbit-breaker");
  assert(initial !== null, "Orbit Breaker should initialize");
  initial.ball = { x: 400, y: 455, vx: 1, vy: 5, radius: 8 };
  const next = advanceAuthoritativeState("orbit-breaker", initial, "player-a", 0);
  assert(next !== null, "a missed ball should not crash the session");
  assert(next.lives === 2, "a missed paddle should consume one life");
  const ball = next.ball as { x: number; y: number; vy: number };
  assert(ball.x === 400 && ball.y === 390, "ball should reset to the launch position");
  assert(ball.vy < 0, "a replacement ball should travel upward");
});

Deno.test("Orbit Breaker durable bricks require a second hit on later levels", () => {
  const initial = initialGameState("orbit-breaker");
  assert(initial !== null, "Orbit Breaker should initialize");
  initial.level = 2;
  const bricks = initial.bricks as Array<Record<string, unknown>>;
  initial.bricks = bricks.map((brick, index) => index === 0
    ? { ...brick, hp: 2, maxHp: 2 }
    : brick);
  initial.ball = { x: 60, y: 80, vx: 0.2, vy: -10, radius: 8 };
  const firstHit = advanceAuthoritativeState("orbit-breaker", initial, "player-a", 0);
  assert(firstHit !== null, "first durable-brick impact should continue");
  const firstBrick = (firstHit.bricks as Array<{ alive: boolean; hp?: number }>)[0];
  assert(firstBrick.alive === true && firstBrick.hp === 1, "first impact should damage, not destroy, a durable brick");
  assert(firstHit.score === 0, "first impact should not award full brick points");
});
Deno.test("Orbit Breaker paddle contact changes the return angle", () => {
  const initial = initialGameState("orbit-breaker");
  assert(initial !== null, "Orbit Breaker should initialize");
  initial.ball = { x: 430, y: 400, vx: 0.2, vy: 5, radius: 8 };
  const next = advanceAuthoritativeState("orbit-breaker", initial, "player-a", 0);
  assert(next !== null, "paddle collision should remain playable");
  const ball = next.ball as { vx: number; vy: number };
  assert(ball.vy < 0, "paddle hit should send the ball upward");
  assert(ball.vx > 0, "right-of-centre paddle contact should angle the ball right");
});

Deno.test("Neon Drift caps long server gaps and does not accelerate under duplicate timestamps", () => {
  const first = advanceAuthoritativeState("neon-drift", null, "player-a", 0, 1000);
  assert(first !== null, "initial multiplayer tick should be available");
  const afterGap = advanceAuthoritativeState("neon-drift", first, "player-a", 0, 9000);
  assert(afterGap !== null, "long server gap should not end the game");
  assert(Math.abs(Number(afterGap.elapsedSeconds) - 0.375) < 0.001, "a delayed tick should be capped at a quarter second");
  const repeated = advanceAuthoritativeState("neon-drift", afterGap, "player-a", 0, 9000);
  assert(repeated !== null, "duplicate millisecond timestamp should be tolerated");
  assert(Math.abs(Number(repeated.elapsedSeconds) - Number(afterGap.elapsedSeconds)) < 0.001, "duplicate timestamps must not advance simulation time");
});

Deno.test("Neon Drift difficulty changes obstacle challenge and survives all-player elimination correctly", () => {
  const normal = initialGameState("neon-drift");
  assert(normal !== null, "standard Neon Drift state should initialize");
  let standard: Record<string, unknown> = normal;
  let hard: Record<string, unknown> = { ...normal, difficulty: "expert" };
  for (let tick = 0; tick < 12; tick++) {
    const timestamp = 1000 + (tick + 1) * 125;
    const standardNext = advanceAuthoritativeState("neon-drift", standard, "player-a", 0, timestamp);
    const hardNext = advanceAuthoritativeState("neon-drift", hard, "player-a", 0, timestamp);
    assert(standardNext !== null && hardNext !== null, "both difficulty simulations should remain active");
    standard = standardNext;
    hard = hardNext;
  }
  const standardObstacles = standard.obstacles as Array<{ speed: number }>;
  const hardObstacles = hard.obstacles as Array<{ speed: number }>;
  assert(standardObstacles.length > 0 && hardObstacles.length > 0, "both difficulty presets should spawn obstacles");
  assert(hardObstacles[0].speed > standardObstacles[0].speed, "expert mode should increase obstacle speed");
  const single = {
    gameKey: "neon-drift", tick: 0, elapsedSeconds: 0, nextObstacleAt: 1,
    spawnSequence: 0, difficulty: "standard",
    players: { "player-a": { x: 400, score: 10, alive: true } },
    obstacles: [{ id: 1, x: 380, y: 370, width: 50, height: 30, speed: 0 }],
    status: "running", lastUpdatedAtMs: 1000
  };
  const eliminated = advanceAuthoritativeState("neon-drift", single, "player-a", 0, 1125);
  assert(eliminated !== null, "collision tick should be simulated");
  assert(eliminated.status === "finished", "session should finish when its last player is eliminated");
});
Deno.test("Neon Drift rejects input from an eliminated player while remaining players continue", () => {
  const previous = {
    gameKey: "neon-drift",
    tick: 4,
    elapsedSeconds: 0.5,
    nextObstacleAt: 1,
    spawnSequence: 0,
    difficulty: "standard",
    players: {
      "player-a": { x: 400, score: 20, alive: false },
      "player-b": { x: 200, score: 20, alive: true }
    },
    obstacles: [],
    status: "running",
    lastUpdatedAtMs: 1000
  };
  assert(advanceAuthoritativeState("neon-drift", previous, "player-a", 1, 1125) === null,
    "eliminated player input must be rejected");
  const next = advanceAuthoritativeState("neon-drift", previous, "player-b", 1, 1125);
  assert(next !== null, "remaining player should continue the shared session");
  const players = next.players as Record<string, { alive: boolean; x: number }>;
  assert(players["player-a"].alive === false, "eliminated player must remain eliminated");
  assert(players["player-b"].alive === true, "active player should remain active");
});
