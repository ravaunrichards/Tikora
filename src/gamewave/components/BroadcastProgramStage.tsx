import { useEffect, useRef, useState } from "react";
import { isLayoutProfile, layoutProfileEvent, readActiveLayoutProfile, type LayoutProfile } from "../lib/layout-profile";

type Props = {
  screen: MediaStream | null;
  av: MediaStream | null;
  onProgramStream: (stream: MediaStream | null) => void;
};

const WIDTH = 1280;
const HEIGHT = 720;

function drawCover(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number, width: number, height: number) {
  if (video.videoWidth <= 0 || video.videoHeight <= 0) return;
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (video.videoWidth - sourceWidth) / 2;
  const sourceY = (video.videoHeight - sourceHeight) / 2;
  ctx.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

function drawPanel(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, title: string, detail: string) {
  ctx.save();
  ctx.fillStyle = "rgba(8, 13, 27, .94)";
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(183, 151, 255, .72)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
  ctx.fillStyle = "#e8ddff";
  ctx.textAlign = "left";
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText(title, x + 20, y + 34);
  ctx.fillStyle = "#a8b4cc";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText(detail, x + 20, y + 62, Math.max(30, width - 40));
  ctx.restore();
}

function drawPip(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, y: number) {
  const insetWidth = width;
  const insetHeight = width * 9 / 16;
  const x = WIDTH - insetWidth - 28;
  const insetY = y;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#111827";
  ctx.fillRect(x - 4, insetY - 4, insetWidth + 8, insetHeight + 8);
  ctx.restore();
  drawCover(ctx, video, x, insetY, insetWidth, insetHeight);
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 3;
  ctx.strokeRect(x, insetY, insetWidth, insetHeight);
}

export default function BroadcastProgramStage({ screen, av, onProgramStream }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState("Waiting for a screen or camera source.");
  const [showCameraOverlay, setShowCameraOverlay] = useState(true);
  const [includeMicrophone, setIncludeMicrophone] = useState(true);
  const [includeSharedAudio, setIncludeSharedAudio] = useState(true);
  const [layoutProfile, setLayoutProfile] = useState<LayoutProfile>(readActiveLayoutProfile);
  const showCameraOverlayRef = useRef(showCameraOverlay);
  const layoutProfileRef = useRef(layoutProfile);
  const programAudioTracksRef = useRef<MediaStreamTrack[]>([]);
  const microphoneTracksRef = useRef<MediaStreamTrack[]>([]);
  const sharedAudioTracksRef = useRef<MediaStreamTrack[]>([]);
  showCameraOverlayRef.current = showCameraOverlay;
  layoutProfileRef.current = layoutProfile;

  useEffect(() => {
    const onLayoutChange = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (isLayoutProfile(detail)) setLayoutProfile(detail);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === "gamewave.active-layout-profile.v1") setLayoutProfile(readActiveLayoutProfile());
    };
    window.addEventListener(layoutProfileEvent, onLayoutChange);
    window.addEventListener("storage", onStorage);
    setLayoutProfile(readActiveLayoutProfile());
    return () => {
      window.removeEventListener(layoutProfileEvent, onLayoutChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    microphoneTracksRef.current.forEach(track => { track.enabled = includeMicrophone; });
  }, [includeMicrophone]);

  useEffect(() => {
    sharedAudioTracksRef.current.forEach(track => { track.enabled = includeSharedAudio; });
  }, [includeSharedAudio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      setStatus("Canvas program output is unavailable in this browser.");
      onProgramStream(null);
      return;
    }

    const screenVideo = document.createElement("video");
    const cameraVideo = document.createElement("video");
    screenVideo.muted = true;
    cameraVideo.muted = true;
    screenVideo.playsInline = true;
    cameraVideo.playsInline = true;
    if (screen) screenVideo.srcObject = screen;
    if (av) cameraVideo.srcObject = av;

    let frame = 0;
    let active = true;
    let output: MediaStream | null = null;
    const clonedAudio: MediaStreamTrack[] = [];
    const sourceVideoTracks = [
      ...(screen?.getVideoTracks() ?? []),
      ...(av?.getVideoTracks() ?? [])
    ];
    const onSourceVideoEnded = () => {
      if (!sourceVideoTracks.some(track => track.readyState === "live")) {
        output?.getTracks().forEach(track => track.stop());
        clonedAudio.forEach(track => track.stop());
        programAudioTracksRef.current = [];
        microphoneTracksRef.current = [];
        sharedAudioTracksRef.current = [];
        onProgramStream(null);
        setStatus("All video sources ended. Start a new screen or camera source.");
      }
    };
    sourceVideoTracks.forEach(track => track.addEventListener("ended", onSourceVideoEnded));

    const hasVideoSource = !!screen?.getVideoTracks().some(track => track.readyState === "live")
      || !!av?.getVideoTracks().some(track => track.readyState === "live");

    try {
      if (!hasVideoSource) throw new Error("Start screen capture or camera video to create a program output.");
      if (typeof canvas.captureStream !== "function") throw new Error("Canvas capture is not supported by this browser.");
      output = canvas.captureStream(30);
      const microphoneClones: MediaStreamTrack[] = [];
      const sharedAudioClones: MediaStreamTrack[] = [];
      for (const track of av?.getAudioTracks() ?? []) {
        if (track.readyState === "live") {
          const clone = track.clone();
          clone.enabled = includeMicrophone;
          microphoneClones.push(clone);
          clonedAudio.push(clone);
          output.addTrack(clone);
        }
      }
      for (const track of screen?.getAudioTracks() ?? []) {
        if (track.readyState === "live") {
          const clone = track.clone();
          clone.enabled = includeSharedAudio;
          sharedAudioClones.push(clone);
          clonedAudio.push(clone);
          output.addTrack(clone);
        }
      }
      microphoneTracksRef.current = microphoneClones;
      sharedAudioTracksRef.current = sharedAudioClones;
      programAudioTracksRef.current = clonedAudio;
      onProgramStream(output);
      setStatus("Program output ready. Your selected saved layout controls the composed stage.");
    } catch (cause) {
      output?.getTracks().forEach(track => track.stop());
      clonedAudio.forEach(track => track.stop());
      programAudioTracksRef.current = [];
      microphoneTracksRef.current = [];
      sharedAudioTracksRef.current = [];
      setStatus(cause instanceof Error ? cause.message : "Unable to create program output.");
      onProgramStream(null);
    }

    const draw = () => {
      if (!active) return;
      context.fillStyle = "#080d18";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      const screenReady = !!screen && screenVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && screenVideo.videoWidth > 0;
      const cameraReady = !!av?.getVideoTracks().some(track => track.readyState === "live") && cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && cameraVideo.videoWidth > 0;
      const profile = layoutProfileRef.current;
      const cameraVisible = !profile.hidden.includes("camera") && showCameraOverlayRef.current;
      const chatVisible = !profile.hidden.includes("chat");
      const playersVisible = !profile.hidden.includes("players");

      if (profile.preset === "split" && screenReady && cameraReady && cameraVisible) {
        const gutter = 12;
        const panelWidth = (WIDTH - gutter) / 2;
        drawCover(context, screenVideo, 0, 0, panelWidth, HEIGHT);
        drawCover(context, cameraVideo, panelWidth + gutter, 0, panelWidth, HEIGHT);
        context.fillStyle = "#080d18";
        context.fillRect(panelWidth, 0, gutter, HEIGHT);
      } else if (profile.preset === "community" && screenReady) {
        const mainWidth = 900;
        const sideX = 916;
        drawCover(context, screenVideo, 0, 0, mainWidth, HEIGHT);
        if (cameraVisible && cameraReady) drawCover(context, cameraVideo, sideX, 0, WIDTH - sideX, 260);
        else drawPanel(context, sideX, 0, WIDTH - sideX, 260, "CAMERA", "Camera panel is hidden or unavailable.");
        let nextY = 276;
        if (playersVisible) {
          drawPanel(context, sideX, nextY, WIDTH - sideX, chatVisible ? 190 : HEIGHT - nextY, "PLAYERS", "Room participants appear in this panel.");
          nextY += 206;
        }
        if (chatVisible) drawPanel(context, sideX, nextY, WIDTH - sideX, HEIGHT - nextY, "LIVE CHAT", "Chat messages appear here when the host app connects its chat feed.");
      } else {
        if (screenReady) drawCover(context, screenVideo, 0, 0, WIDTH, HEIGHT);
        else if (cameraReady) drawCover(context, cameraVideo, 0, 0, WIDTH, HEIGHT);
        else {
          context.fillStyle = "#a8b4cc";
          context.textAlign = "center";
          context.font = "600 30px system-ui, sans-serif";
          context.fillText("GAMEWAVE PROGRAM STAGE", WIDTH / 2, HEIGHT / 2 - 12);
          context.font = "20px system-ui, sans-serif";
          context.fillText("Start screen capture or camera to populate the stage", WIDTH / 2, HEIGHT / 2 + 28);
        }

        if (cameraVisible && screenReady && cameraReady) {
          const pipWidth = profile.preset === "pip" ? 420 : 320;
          drawPip(context, cameraVideo, pipWidth, profile.preset === "pip" ? 28 : HEIGHT - pipWidth * 9 / 16 - 28);
        }
        if (chatVisible || playersVisible) {
          const panelWidth = 270;
          const panelHeight = 76;
          const panels = Number(chatVisible) + Number(playersVisible);
          const startX = WIDTH - 28 - panelWidth;
          let y = HEIGHT - 28 - panels * (panelHeight + 8);
          if (playersVisible) {
            drawPanel(context, startX, y, panelWidth, panelHeight, "PLAYERS", "Room roster panel");
            y += panelHeight + 8;
          }
          if (chatVisible) drawPanel(context, startX, y, panelWidth, panelHeight, "LIVE CHAT", "Chat feed panel");
        }
      }

      frame = requestAnimationFrame(draw);
    };

    void screenVideo.play().catch(() => undefined);
    void cameraVideo.play().catch(() => undefined);
    draw();

    return () => {
      active = false;
      cancelAnimationFrame(frame);
      sourceVideoTracks.forEach(track => track.removeEventListener("ended", onSourceVideoEnded));
      screenVideo.pause();
      cameraVideo.pause();
      screenVideo.srcObject = null;
      cameraVideo.srcObject = null;
      clonedAudio.forEach(track => track.stop());
      programAudioTracksRef.current = [];
      microphoneTracksRef.current = [];
      sharedAudioTracksRef.current = [];
      output?.getVideoTracks().forEach(track => track.stop());
      onProgramStream(null);
    };
  }, [screen, av, onProgramStream]);

  return <section aria-labelledby="program-stage-title" style={{ marginTop: 24, padding: 20, border: "1px solid var(--border, #334155)", borderRadius: 14 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
      <div>
        <h3 id="program-stage-title" style={{ margin: 0 }}>Composed program stage</h3>
        <p style={{ margin: "6px 0 0", opacity: 0.75 }}>Your saved layout controls screen, camera, chat and participant regions in the actual canvas stream. Audio remains independently muteable.</p>
      </div>
      <span role="status" aria-live="polite">{status}</span>
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
      <button type="button" aria-pressed={showCameraOverlay} onClick={() => setShowCameraOverlay(value => !value)} disabled={!screen || !av?.getVideoTracks().some(track => track.readyState === "live")}>{showCameraOverlay ? "Hide camera overlay" : "Show camera overlay"}</button>
      <button type="button" aria-pressed={includeMicrophone} onClick={() => setIncludeMicrophone(value => !value)} disabled={!av?.getAudioTracks().some(track => track.readyState === "live")}>{includeMicrophone ? "Mute program microphone" : "Unmute program microphone"}</button>
      <button type="button" aria-pressed={includeSharedAudio} onClick={() => setIncludeSharedAudio(value => !value)} disabled={!screen?.getAudioTracks().some(track => track.readyState === "live")}>{includeSharedAudio ? "Mute shared audio" : "Unmute shared audio"}</button>
    </div>
    <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} aria-label="Composed broadcast program preview" style={{ display: "block", width: "100%", aspectRatio: "16 / 9", background: "#080d18", borderRadius: 10 }} />
  </section>;
}
