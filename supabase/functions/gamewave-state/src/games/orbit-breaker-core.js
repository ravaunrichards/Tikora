export const ORBIT_BREAKER_WIDTH = 800;
export const ORBIT_BREAKER_HEIGHT = 450;
export const ORBIT_BREAKER_PADDLE_Y = 412;
export const ORBIT_BREAKER_BALL_RADIUS = 8;
export const ORBIT_BREAKER_BRICK_WIDTH = 62;
export const ORBIT_BREAKER_BRICK_HEIGHT = 16;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createOrbitBreakerState(level = 1, lives = 3, score = 0) {
  const safeLevel = clamp(Math.floor(Number(level) || 1), 1, 99);
  const bricks = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const hp = safeLevel > 1 && row < Math.min(3, safeLevel - 1) ? 2 : 1;
      bricks.push({
        id: row * 10 + col,
        x: 45 + col * 72,
        y: 55 + row * 28,
        alive: true,
        hp,
        maxHp: hp,
        points: 10 + row * 2
      });
    }
  }
  const speed = 1 + Math.min(0.32, (safeLevel - 1) * 0.045);
  return {
    gameKey: "orbit-breaker",
    tick: 0,
    level: safeLevel,
    paddleX: 345,
    paddleWidth: 110,
    ball: { x: 400, y: 390, vx: 3.3 * speed, vy: -4 * speed, radius: ORBIT_BREAKER_BALL_RADIUS },
    bricks,
    score: Math.max(0, Number(score) || 0),
    lives: clamp(Math.floor(Number(lives) || 0), 0, 99),
    combo: 0,
    status: "running"
  };
}

function collideBallWithBrick(ball, brick) {
  const radius = Number(ball.radius) || ORBIT_BREAKER_BALL_RADIUS;
  const closestX = clamp(ball.x, brick.x, brick.x + ORBIT_BREAKER_BRICK_WIDTH);
  const closestY = clamp(ball.y, brick.y, brick.y + ORBIT_BREAKER_BRICK_HEIGHT);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  if (dx * dx + dy * dy > radius * radius) return false;

  const overlapX = radius + Math.min(ball.x - brick.x, brick.x + ORBIT_BREAKER_BRICK_WIDTH - ball.x);
  const overlapY = radius + Math.min(ball.y - brick.y, brick.y + ORBIT_BREAKER_BRICK_HEIGHT - ball.y);
  if (overlapX < overlapY) ball.vx = -ball.vx;
  else ball.vy = -ball.vy;
  return true;
}

export function stepOrbitBreaker(previous, direction = 0, frameDelta = 1) {
  if (!previous || previous.status !== "running") return previous;
  const dt = clamp(Number(frameDelta) || 0, 0, 3);
  if (dt <= 0) return previous;

  const state = {
    ...previous,
    tick: (Number(previous.tick) || 0) + 1,
    bricks: Array.isArray(previous.bricks) ? previous.bricks.map(brick => ({ ...brick })) : []
  };
  const paddleWidth = clamp(Number(state.paddleWidth) || 110, 70, 190);
  state.paddleWidth = paddleWidth;
  state.paddleX = clamp(
    (Number(state.paddleX) || 0) + clamp(Number(direction) || 0, -1, 1) * 14 * dt,
    0,
    ORBIT_BREAKER_WIDTH - paddleWidth
  );

  const originalBall = previous.ball && typeof previous.ball === "object" ? previous.ball : {};
  const ball = {
    x: Number(originalBall.x) || 400,
    y: Number(originalBall.y) || 390,
    vx: Number(originalBall.vx) || 3.3,
    vy: Number(originalBall.vy) || -4,
    radius: clamp(Number(originalBall.radius) || ORBIT_BREAKER_BALL_RADIUS, 4, 16)
  };
  const previousY = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.x - ball.radius < 0) {
    ball.x = ball.radius;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + ball.radius > ORBIT_BREAKER_WIDTH) {
    ball.x = ORBIT_BREAKER_WIDTH - ball.radius;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y - ball.radius < 0) {
    ball.y = ball.radius;
    ball.vy = Math.abs(ball.vy);
  }

  const paddleTop = ORBIT_BREAKER_PADDLE_Y;
  if (ball.vy > 0 && previousY + ball.radius <= paddleTop && ball.y + ball.radius >= paddleTop &&
      ball.x + ball.radius >= state.paddleX && ball.x - ball.radius <= state.paddleX + paddleWidth) {
    ball.y = paddleTop - ball.radius - 0.01;
    const hitOffset = clamp(
      (ball.x - (state.paddleX + paddleWidth / 2)) / (paddleWidth / 2),
      -1,
      1
    );
    const speed = Math.max(4.5, Math.hypot(ball.vx, ball.vy));
    const angle = hitOffset * 0.92;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    state.combo = 0;
  }

  let hitBrick = false;
  for (let index = 0; index < state.bricks.length; index += 1) {
    const brick = state.bricks[index];
    if (brick.alive === false || !collideBallWithBrick(ball, brick)) continue;
    const hp = Math.max(1, Math.floor(Number(brick.hp) || 1)) - 1;
    if (hp <= 0) {
      brick.alive = false;
      state.score = Math.max(0, Number(state.score) || 0) + Math.max(1, Number(brick.points) || 10) * (1 + Math.min(4, Number(state.combo) || 0));
      state.combo = Math.min(5, (Number(state.combo) || 0) + 1);
    } else {
      brick.hp = hp;
      state.combo = 0;
    }
    hitBrick = true;
    break;
  }

  if (ball.y - ball.radius > ORBIT_BREAKER_HEIGHT) {
    state.lives = Math.max(0, (Number(state.lives) || 0) - 1);
    state.combo = 0;
    if (state.lives <= 0) {
      state.status = "lost";
    } else {
      const speed = 1 + Math.min(0.32, (Math.max(1, Number(state.level) || 1) - 1) * 0.045);
      ball.x = 400;
      ball.y = 390;
      ball.vx = (state.tick % 2 === 0 ? 3.3 : -3.3) * speed;
      ball.vy = -4 * speed;
      state.paddleX = (ORBIT_BREAKER_WIDTH - paddleWidth) / 2;
    }
  } else if (state.bricks.length > 0 && state.bricks.every(brick => brick.alive === false)) {
    state.status = "won";
  }

  state.ball = ball;
  state.lastBrickHit = hitBrick;
  return state;
}

export function advanceOrbitBreakerLevel(previous) {
  if (!previous || previous.status !== "won") return previous;
  return createOrbitBreakerState(
    Math.min(99, (Number(previous.level) || 1) + 1),
    Math.max(1, Number(previous.lives) || 1),
    Math.max(0, Number(previous.score) || 0)
  );
}
