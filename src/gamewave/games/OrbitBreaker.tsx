import { useEffect, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Trophy } from "lucide-react";
import { readGamepadDirection, type ControllerProfile } from "../lib/controller-profile";
import { playGamepadRumble } from "../lib/gamepad-haptics";
import { useGameWaveSessionSync } from "../hooks/useGameWaveSessionSync";

type Brick = { x: number; y: number; alive: boolean };

export default function OrbitBreaker({ onExit, profile, multiplayerSessionId = null, multiplayerRole = "member" }: { onExit: () => void; profile: ControllerProfile; multiplayerSessionId?: string | null; multiplayerRole?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const touchDirection = useRef(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [best, setBest] = useState(() => {
    try { return Number(window.localStorage.getItem("gamewave.orbitbreaker.best") || 0); } catch { return 0; }
  });
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [runKey, setRunKey] = useState(0);
  const sync = useGameWaveSessionSync(multiplayerSessionId, Boolean(multiplayerSessionId), multiplayerRole !== "spectator");
  const syncSnapshotRef = useRef(sync.snapshot);
  const submitInputRef = useRef(sync.submitInput);
  const scoreDisplayRef = useRef(0);
  const livesDisplayRef = useRef(3);
  syncSnapshotRef.current = sync.snapshot;
  submitInputRef.current = sync.submitInput;

  useEffect(() => {
    if (multiplayerSessionId) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const width = 800, height = 450;
    canvas.width = width; canvas.height = height;
    const paddle = { x: width / 2 - 55, y: height - 38, width: 110, height: 12 };
    const ball = { x: width / 2, y: height - 60, vx: 3.3, vy: -4 };
    const bricks: Brick[] = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 10; col++) bricks.push({ x: 45 + col * 72, y: 55 + row * 28, alive: true });
    }
    let frameId = 0, active = true, frame = 0, currentScore = 0, currentLives = 3;
    const keys = new Set<string>();
    const keyDown = (event: KeyboardEvent) => { keys.add(event.key.toLowerCase()); };
    const keyUp = (event: KeyboardEvent) => { keys.delete(event.key.toLowerCase()); };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);

    const draw = () => {
      if (!active) return;
      frame++;
      const padInput = readGamepadDirection(profile);
      const left = keys.has(profile.leftKey.toLowerCase()) || touchDirection.current < 0 || padInput.left;
      const right = keys.has(profile.rightKey.toLowerCase()) || touchDirection.current > 0 || padInput.right;
      if (left) paddle.x -= 6;
      if (right) paddle.x += 6;
      paddle.x = Math.max(0, Math.min(width - paddle.width, paddle.x));

      ball.x += ball.vx; ball.y += ball.vy;
      if (ball.x < 9 || ball.x > width - 9) ball.vx *= -1;
      if (ball.y < 9) ball.vy *= -1;
      if (ball.y + 8 >= paddle.y && ball.x >= paddle.x && ball.x <= paddle.x + paddle.width && ball.vy > 0) {
        ball.vy = -Math.abs(ball.vy);
        ball.vx = ((ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2)) * 5;
      }
      if (ball.y > height + 12) {
        currentLives--;
        setLives(currentLives);
        if (currentLives <= 0) {
          playGamepadRumble(profile.vibrationEnabled, 220, 0.8, profile.selectedGamepadIndex);
          active = false; setStatus("lost");
          setBest(old => {
            const next = Math.max(old, currentScore);
            try { window.localStorage.setItem("gamewave.orbitbreaker.best", String(next)); } catch { /* storage may be disabled */ }
            return next;
          });
          return;
        }
        ball.x = width / 2; ball.y = height - 60; ball.vx = 3.3; ball.vy = -4;
        paddle.x = width / 2 - paddle.width / 2;
      }

      bricks.forEach(brick => {
        if (!brick.alive) return;
        if (ball.x > brick.x && ball.x < brick.x + 62 && ball.y > brick.y && ball.y < brick.y + 16) {
          brick.alive = false; ball.vy *= -1; currentScore += 10;
          playGamepadRumble(profile.vibrationEnabled, 65, 0.22, profile.selectedGamepadIndex);
          setScore(currentScore);
        }
      });
      if (bricks.every(brick => !brick.alive)) {
        active = false; setStatus("won");
        setBest(old => {
          const next = Math.max(old, currentScore);
          try { window.localStorage.setItem("gamewave.orbitbreaker.best", String(next)); } catch { /* storage may be disabled */ }
          return next;
        });
        return;
      }

      ctx.clearRect(0,0,width,height);
      ctx.fillStyle = "#08111e"; ctx.fillRect(0,0,width,height);
      ctx.strokeStyle = "#40c9ff18";
      for (let x=0;x<width;x+=40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,height); ctx.stroke(); }
      bricks.forEach((brick,index) => {
        if (!brick.alive) return;
        ctx.fillStyle = ["#62d5ff","#7f9bff","#b28cff","#ff9cc8","#ffbf75"][Math.floor(index/10)];
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
        ctx.fillRect(brick.x,brick.y,62,16); ctx.shadowBlur = 0;
      });
      ctx.fillStyle = "#9be8ff"; ctx.shadowColor = "#4bcfff"; ctx.shadowBlur = 18;
      ctx.fillRect(paddle.x,paddle.y,paddle.width,paddle.height);
      ctx.beginPath(); ctx.arc(ball.x,ball.y,8,0,Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
      if (frame % 10 === 0) setLives(currentLives);
      frameId = window.requestAnimationFrame(draw);
    };
    frameId = window.requestAnimationFrame(draw);
    return () => {
      active = false; window.cancelAnimationFrame(frameId);
      window.removeEventListener("keydown",keyDown);
      window.removeEventListener("keyup",keyUp);
    };
  }, [profile,runKey,multiplayerSessionId]);


  useEffect(() => {
    if (!multiplayerSessionId) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const width = 800, height = 450;
    canvas.width = width; canvas.height = height;
    const keys = new Set<string>();
    let raf = 0, pending = false, active = true;
    const down = (event: KeyboardEvent) => keys.add(event.key.toLowerCase());
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    const draw = () => {
      if (!active) return;
      const state = syncSnapshotRef.current?.state as {
        paddleX?: number; ball?: { x?: number; y?: number }; bricks?: { x?: number; y?: number; alive?: boolean }[];
        score?: number; lives?: number; status?: "running" | "won" | "lost";
      } | undefined;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#08111e"; ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "#40c9ff18";
      for (let x = 0; x < width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
      (state?.bricks ?? []).forEach((brick, index) => {
        if (brick.alive === false) return;
        ctx.fillStyle = ["#62d5ff","#7f9bff","#b28cff","#ff9cc8","#ffbf75"][Math.floor(index / 10)];
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
        ctx.fillRect(Number(brick.x ?? 0), Number(brick.y ?? 0), 62, 16);
      });
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#9be8ff"; ctx.shadowColor = "#4bcfff"; ctx.shadowBlur = 18;
      ctx.fillRect(Number(state?.paddleX ?? 345), 412, 110, 12);
      ctx.beginPath(); ctx.arc(Number(state?.ball?.x ?? 400), Number(state?.ball?.y ?? 390), 8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      const nextScore = Number(state?.score ?? 0), nextLives = Number(state?.lives ?? 3);
      if (nextScore !== scoreDisplayRef.current) { scoreDisplayRef.current = nextScore; setScore(nextScore); }
      if (nextLives !== livesDisplayRef.current) { livesDisplayRef.current = nextLives; setLives(nextLives); }
      if (state?.status === "won" || state?.status === "lost") setStatus(state.status);
      raf = window.requestAnimationFrame(draw);
    };
    const inputTimer = window.setInterval(() => {
      if (!active || multiplayerRole === "spectator" || pending) return;
      const padInput = readGamepadDirection(profile);
      const left = keys.has(profile.leftKey.toLowerCase()) || touchDirection.current < 0 || padInput.left;
      const right = keys.has(profile.rightKey.toLowerCase()) || touchDirection.current > 0 || padInput.right;
      const direction: -1 | 0 | 1 = left === right ? 0 : left ? -1 : 1;
      pending = true;
      void submitInputRef.current(direction).catch(() => undefined).finally(() => { pending = false; });
    }, 125);
    raf = window.requestAnimationFrame(draw);
    return () => {
      active = false; window.clearInterval(inputTimer); window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down); window.removeEventListener("keyup", up);
    };
  }, [multiplayerSessionId, multiplayerRole, profile]);

  return <div className="neon-game orbit-game">
    <div className="neon-game-head">
      <button className="secondary-button" onClick={onExit}><ArrowLeft size={15}/> Back to library</button>
      <div><span className="eyebrow">{multiplayerSessionId ? `MULTIPLAYER · ${sync.connectionState.toUpperCase()}` : "GAMEWAVE ORIGINAL"}</span><h2>ORBIT BREAKER</h2></div>
      <div className="game-score"><span>SCORE · LIVES {lives}</span><b>{score.toString().padStart(4,"0")}</b></div>
    </div>
    <canvas ref={canvasRef} className="neon-canvas" aria-label="Orbit Breaker. Move the paddle with configured keys, touch controls, or a connected gamepad."/>
    {(status !== "playing" || (multiplayerSessionId && (sync.sessionStatus === "finished" || sync.sessionStatus === "aborted"))) && <div className="game-over"><Trophy size={30}/><h3>{status === "won" ? "Field cleared!" : "Out of lives"}</h3><p>Final score: {score}</p>{!multiplayerSessionId && <button className="primary-button" onClick={() => { setScore(0); setLives(3); setStatus("playing"); setRunKey(value => value+1); }}><RotateCcw size={15}/> Play again</button>}</div>}
    <div className="neon-controls"><span>{multiplayerSessionId ? (multiplayerRole === "spectator" ? "SPECTATOR · WATCH ONLY" : "SHARED SERVER SESSION") : `${profile.leftKey} / ${profile.rightKey} / GAMEPAD`}</span><div className="touch-controls"><button aria-label="Move left" onPointerDown={() => touchDirection.current=-1} onPointerUp={() => touchDirection.current=0} onPointerCancel={() => touchDirection.current=0} onPointerLeave={() => touchDirection.current=0}>◀</button><button aria-label="Move right" onPointerDown={() => touchDirection.current=1} onPointerUp={() => touchDirection.current=0} onPointerCancel={() => touchDirection.current=0} onPointerLeave={() => touchDirection.current=0}>▶</button></div><span><Trophy size={13}/> BEST {best}</span></div>
  </div>;
}
