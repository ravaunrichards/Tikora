import { useEffect, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Trophy } from "lucide-react";
import { readGamepadDirection, type ControllerProfile } from "../lib/controller-profile";
import { playGamepadRumble } from "../lib/gamepad-haptics";
import { useGameWaveSessionSync } from "../hooks/useGameWaveSessionSync";

type Obstacle = { x: number; y: number; width: number; height: number; speed: number };

export default function NeonDrift({ onExit, profile, multiplayerSessionId = null, multiplayerRole = "member" }: { onExit: () => void; profile: ControllerProfile; multiplayerSessionId?: string | null; multiplayerRole?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const touchDirection = useRef(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    try { return Number(window.localStorage.getItem("gamewave.neondrift.best") || 0); } catch { return 0; }
  });
  const [gameOver, setGameOver] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const sync = useGameWaveSessionSync(multiplayerSessionId, Boolean(multiplayerSessionId), multiplayerRole !== "spectator");
  const syncSnapshotRef = useRef(sync.snapshot);
  const submitInputRef = useRef(sync.submitInput);
  const scoreDisplayRef = useRef(0);
  syncSnapshotRef.current = sync.snapshot;
  submitInputRef.current = sync.submitInput;

  useEffect(() => {
    if (multiplayerSessionId) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const width = 800;
    const height = 450;
    canvas.width = width;
    canvas.height = height;
    let playerX = width / 2;
    const playerY = height - 74;
    let obstacles: Obstacle[] = [];
    let frame = 0;
    let currentScore = 0;
    let animationFrame = 0;
    let active = true;
    const keys = new Set<string>();

    const down = (event: KeyboardEvent) => {
      if ([profile.leftKey, profile.rightKey].includes(event.key)) event.preventDefault();
      keys.add(event.key.toLowerCase());
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    const draw = () => {
      if (!active) return;
      frame++;
      const padInput = readGamepadDirection(profile);
      const left = keys.has(profile.leftKey.toLowerCase()) || touchDirection.current < 0 || padInput.left;
      const right = keys.has(profile.rightKey.toLowerCase()) || touchDirection.current > 0 || padInput.right;
      if (left) playerX -= 5.5;
      if (right) playerX += 5.5;
      playerX = Math.max(28, Math.min(width - 28, playerX));

      if (frame % Math.max(20, 54 - Math.floor(currentScore / 100)) === 0) {
        const obstacleWidth = 30 + Math.random() * 38;
        obstacles.push({
          x: 20 + Math.random() * (width - obstacleWidth - 40),
          y: -40,
          width: obstacleWidth,
          height: 20 + Math.random() * 25,
          speed: 3 + Math.min(5, currentScore / 450)
        });
      }
      obstacles = obstacles.filter(item => item.y < height + 60);
      obstacles.forEach(item => item.y += item.speed);

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#090d1b";
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "#7c5cff20";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = (frame * 3) % 40; y < height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }
      ctx.fillStyle = "#b78cff";
      ctx.shadowColor = "#a855f7";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(playerX, playerY - 25);
      ctx.lineTo(playerX - 22, playerY + 20);
      ctx.lineTo(playerX + 22, playerY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      let hit = false;
      obstacles.forEach(item => {
        ctx.fillStyle = "#ff6b9d";
        ctx.shadowColor = "#ff4f87";
        ctx.shadowBlur = 14;
        ctx.fillRect(item.x, item.y, item.width, item.height);
        ctx.shadowBlur = 0;
        const closestX = Math.max(item.x, Math.min(playerX, item.x + item.width));
        const closestY = Math.max(item.y, Math.min(playerY, item.y + item.height));
        if (Math.hypot(playerX - closestX, playerY - closestY) < 22) hit = true;
      });

      if (hit) {
        playGamepadRumble(profile.vibrationEnabled, 180, 0.7, profile.selectedGamepadIndex);
        active = false;
        const finalScore = Math.floor(currentScore);
        setScore(finalScore);
        setGameOver(true);
        setBest(previous => {
          const next = Math.max(previous, finalScore);
          try { window.localStorage.setItem("gamewave.neondrift.best", String(next)); } catch { /* storage may be disabled */ }
          return next;
        });
        return;
      }
      currentScore += 0.18;
      if (frame % 8 === 0) setScore(Math.floor(currentScore));
      animationFrame = window.requestAnimationFrame(draw);
    };

    animationFrame = window.requestAnimationFrame(draw);
    return () => {
      active = false;
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [profile, runKey, multiplayerSessionId]);


  useEffect(() => {
    if (!multiplayerSessionId) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const width = 800, height = 450;
    canvas.width = width; canvas.height = height;
    const keys = new Set<string>();
    let frame = 0, raf = 0, pending = false, active = true;
    const down = (event: KeyboardEvent) => {
      if ([profile.leftKey, profile.rightKey].includes(event.key)) event.preventDefault();
      keys.add(event.key.toLowerCase());
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const draw = () => {
      if (!active) return;
      frame++;
      const state = syncSnapshotRef.current?.state as {
        players?: Record<string, { x?: number; score?: number; alive?: boolean }>;
        obstacles?: { x?: number; y?: number; width?: number; height?: number }[];
        status?: string;
      } | undefined;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#090d1b"; ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "#7c5cff20"; ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
      for (let y = (frame * 2) % 40; y < height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
      (state?.obstacles ?? []).forEach(item => {
        ctx.fillStyle = "#ff6b9d"; ctx.shadowColor = "#ff4f87"; ctx.shadowBlur = 12;
        ctx.fillRect(Number(item.x ?? 0), Number(item.y ?? 0), Number(item.width ?? 30), Number(item.height ?? 24));
      });
      ctx.shadowBlur = 0;
      const players = Object.values(state?.players ?? {});
      players.forEach((player, index) => {
        if (player.alive === false) return;
        const x = Math.max(28, Math.min(772, Number(player.x ?? 400)));
        ctx.fillStyle = index % 2 ? "#65e6ff" : "#b78cff";
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 20;
        ctx.beginPath(); ctx.moveTo(x, 351); ctx.lineTo(x - 22, 396); ctx.lineTo(x + 22, 396); ctx.closePath(); ctx.fill();
      });
      ctx.shadowBlur = 0;
      const topScore = players.reduce((value, player) => Math.max(value, Number(player.score ?? 0)), 0);
      if (topScore !== scoreDisplayRef.current) { scoreDisplayRef.current = topScore; setScore(topScore); }
      if (state?.status === "finished") setGameOver(true);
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

  return <div className="neon-game">
    <div className="neon-game-head">
      <button className="secondary-button" onClick={onExit}><ArrowLeft size={15}/> Back to library</button>
      <div><span className="eyebrow">{multiplayerSessionId ? `MULTIPLAYER · ${sync.connectionState.toUpperCase()}` : "GAMEWAVE ORIGINAL"}</span><h2>NEON DRIFT</h2></div>
      <div className="game-score"><span>SCORE</span><b>{score.toString().padStart(4, "0")}</b></div>
    </div>
    <canvas ref={canvasRef} className="neon-canvas" aria-label="Neon Drift. Use configured keyboard keys, touch buttons, or a connected gamepad."/>
    {(gameOver || (multiplayerSessionId && sync.sessionStatus === "finished")) && <div className="game-over"><Trophy size={30}/><h3>Run complete</h3><p>Final score: {score}</p>{!multiplayerSessionId && <button className="primary-button" onClick={() => { setScore(0); setGameOver(false); setRunKey(value => value + 1); }}><RotateCcw size={15}/> Play again</button>}</div>}
    <div className="neon-controls">
      <span>{multiplayerSessionId ? (multiplayerRole === "spectator" ? "SPECTATOR · WATCH ONLY" : "SHARED SERVER SESSION") : `${profile.leftKey} / ${profile.rightKey} / GAMEPAD`}</span>
      <div className="touch-controls">
        <button aria-label="Move left" onPointerDown={() => touchDirection.current = -1} onPointerUp={() => touchDirection.current = 0} onPointerCancel={() => touchDirection.current = 0} onPointerLeave={() => touchDirection.current = 0}>◀</button>
        <button aria-label="Move right" onPointerDown={() => touchDirection.current = 1} onPointerUp={() => touchDirection.current = 0} onPointerCancel={() => touchDirection.current = 0} onPointerLeave={() => touchDirection.current = 0}>▶</button>
      </div>
      <span><Trophy size={13}/> BEST {best}</span>
    </div>
  </div>;
}