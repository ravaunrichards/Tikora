import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Activity, Gamepad2, MonitorUp, Radio, Settings2, ShieldCheck, Users, Video, Play, Square, Wifi, ChevronRight, Zap } from "lucide-react";
import { useGamepads } from "./hooks/useGamepads";
import { readCapabilities } from "./lib/capabilities";
import { startCameraAndMicrophone, startScreenCapture, type CaptureSession } from "./lib/capture";
import NeonDrift from "./games/NeonDrift";
import OrbitBreaker from "./games/OrbitBreaker";
import ControllerSettings from "./components/ControllerSettings";
import { useControllerProfile } from "./hooks/useControllerProfile";
import MultiplayerHub from "./components/MultiplayerHub";
import BroadcastRecorder from "./components/BroadcastRecorder";
import BroadcastProgramStage from "./components/BroadcastProgramStage";
import BroadcastSessionControl from "./components/BroadcastSessionControl";
import LiveKitBroadcastRoom from "./components/LiveKitBroadcastRoom";
import LayoutStudio from "./components/LayoutStudio";
import type { Room } from "livekit-client";

type Tab = "overview" | "library" | "multiplayer" | "broadcast" | "layouts" | "settings";
type LayoutMode = "immersive" | "pip" | "broadcast" | "multiplayer" | "custom";

const games = [
  { id: "neon-drift", name: "Neon Drift", genre: "Arcade racer", mode: "Solo / Local", color: "violet", description: "A quick reflex challenge built for controller-first play." },
  { id: "orbit-breaker", name: "Orbit Breaker", genre: "Arcade action", mode: "Solo", color: "blue", description: "Clear the field, chain your hits, and beat your best score." },
];

type EmbeddedLiveSession = {
  id: string;
  roomName: string;
  title: string;
  hostName: string;
  hostUserId?: string;
  role: "host" | "co_host" | "guest" | "viewer";
  canPublish: boolean;
  room: Room | null;
};

export default function App({
  embedded = false,
  liveSession = null,
  onReturnToLive
}: {
  embedded?: boolean;
  liveSession?: EmbeddedLiveSession | null;
  onReturnToLive?: () => void;
} = {}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [layout, setLayout] = useState<LayoutMode>("immersive");
  const [selectedGame, setSelectedGame] = useState(games[0].id);
  const [playing, setPlaying] = useState(false);
  const [multiplayerSessionId, setMultiplayerSessionId] = useState<string | null>(null);
  const [multiplayerRole, setMultiplayerRole] = useState("member");
  const [multiplayerGameKey, setMultiplayerGameKey] = useState("neon-drift");
  const [broadcastRoomId, setBroadcastRoomId] = useState<string | null>(null);
  const [broadcastRoomIsHost, setBroadcastRoomIsHost] = useState(false);
  const handleMultiplayerSession = useCallback((sessionId: string | null, role: string, gameKey: string) => {
    setMultiplayerSessionId(sessionId);
    setMultiplayerRole(role);
    setMultiplayerGameKey(gameKey);
  }, []);

  const handleBroadcastRoomChange = useCallback((roomId: string | null, isHost: boolean) => {
    setBroadcastRoomId(roomId);
    setBroadcastRoomIsHost(isHost);
  }, []);
  const [screen, setScreen] = useState<CaptureSession | null>(null);
  const [av, setAv] = useState<CaptureSession | null>(null);
  const [programStream, setProgramStream] = useState<MediaStream | null>(null);
  const [notice, setNotice] = useState("");
  const previewRef = useRef<HTMLVideoElement>(null);
  const gamepads = useGamepads();
  const controller = useControllerProfile();
  const capabilities = useMemo(() => readCapabilities(), []);
  const game = games.find(item => item.id === selectedGame)!;

  useEffect(() => {
    if (previewRef.current && screen) previewRef.current.srcObject = screen.stream;
    return () => { if (previewRef.current) previewRef.current.srcObject = null; };
  }, [screen]);

  useEffect(() => () => { screen?.stop(); }, [screen]);
  useEffect(() => () => { av?.stop(); }, [av]);

  async function beginScreen() {
    try { setNotice(""); const session = await startScreenCapture(); setScreen(old => { old?.stop(); return session; }); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Unable to start screen capture."); }
  }
  async function beginAV() {
    try { setNotice(""); const session = await startCameraAndMicrophone(); setAv(old => { old?.stop(); return session; }); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Unable to access camera and microphone."); }
  }

  const nav: { id: Tab; label: string; icon: typeof Activity }[] = [
    { id: "overview", label: "Command center", icon: Activity },
    { id: "library", label: "Game library", icon: Gamepad2 },
    { id: "multiplayer", label: "Multiplayer", icon: Users },
    { id: "broadcast", label: "Broadcast studio", icon: Radio },
    { id: "layouts", label: "Layout editor", icon: MonitorUp },
    { id: "settings", label: "Preferences", icon: Settings2 }
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Zap size={22} fill="currentColor" /></div><div><b>GAMEWAVE</b><small>PLAY • CONNECT • BROADCAST</small></div></div>
      <div className="workspace-label">{embedded ? "TIKORA GAMEWAVE" : "WORKSPACE"}</div>
      <nav>{nav.map(item => <button key={item.id} className={tab === item.id ? "nav-item active" : "nav-item"} onClick={() => setTab(item.id)}><item.icon size={18}/><span>{item.label}</span>{tab === item.id && <ChevronRight size={15}/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="connection"><span className="pulse-dot"/><span>Local workspace ready</span></div><div className="profile"><div className="avatar">GW</div><div><b>Player One</b><small>{embedded ? "TIKORA account" : "Standalone profile"}</small></div><Settings2 size={17}/></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><span className="eyebrow">{embedded ? "TIKORA GAMING PLATFORM" : "INDEPENDENT GAMING PLATFORM"}</span><h1>{nav.find(item => item.id === tab)?.label}</h1></div><div className="top-actions"><span className="secure-pill"><ShieldCheck size={15}/> Permission-first</span><button className="icon-button" onClick={() => setTab("settings")} aria-label="Settings"><Settings2 size={19}/></button></div></header>
      {notice && <div className="notice" role="alert">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}
      {tab === "overview" && <section className="page">
        <div className="hero"><div className="hero-copy"><span className="hero-tag"><span className="pulse-dot"/> YOUR GAME. YOUR STAGE.</span><h2>Every session<br/><em>starts here.</em></h2><p>Launch a game, connect your controller, invite your crew, and prepare gameplay for broadcast — all from one independent workspace.</p><div className="hero-actions"><button className="primary-button" onClick={() => setTab("library")}><Play size={17} fill="currentColor"/> Explore games</button><button className="secondary-button" onClick={() => setTab("broadcast")}><Radio size={17}/> Open broadcast studio</button></div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-console"><Gamepad2 size={112} strokeWidth={1.1}/><span className="console-glow"/></div><div className="floating-chip chip-top"><Wifi size={14}/> STAGE READY</div><div className="floating-chip chip-bottom"><Gamepad2 size={14}/> {gamepads.length} CONTROLLER{gamepads.length === 1 ? "" : "S"}</div></div></div>
        <div className="section-heading"><div><span className="eyebrow">YOUR SETUP</span><h3>Session readiness</h3></div><span className="muted">Browser and device capabilities</span></div>
        <div className="stats-grid"><StatusCard icon={<Gamepad2/>} title="Controllers" value={String(gamepads.length).padStart(2,"0")} detail={gamepads.length ? "Connected and detected" : "Connect a gamepad"} good={gamepads.length > 0}/><StatusCard icon={<MonitorUp/>} title="Screen capture" value={capabilities.screenCapture === "permission-required" ? "Ready" : "N/A"} detail="Permission requested when started" good={capabilities.screenCapture !== "unsupported"}/><StatusCard icon={<Video/>} title="Camera & mic" value={capabilities.camera === "permission-required" ? "Ready" : "N/A"} detail="Local preview only; not streaming" good={capabilities.camera !== "unsupported"}/><StatusCard icon={<ShieldCheck/>} title="Secure context" value={capabilities.secureContext ? "Secure" : "Required"} detail="HTTPS needed for media devices" good={capabilities.secureContext}/></div>
        <div className="section-heading"><div><span className="eyebrow">PICK UP AND PLAY</span><h3>Featured games</h3></div><button className="text-button" onClick={() => setTab("library")}>View library <ChevronRight size={16}/></button></div>
        <div className="game-grid">{games.map(item => <GameCard key={item.id} game={item} onSelect={() => { setSelectedGame(item.id); setTab("library"); }}/>)}</div>
      </section>}
      {tab === "library" && <section className="page"><div className="section-heading"><div><span className="eyebrow">PLAYABLE PROTOTYPES</span><h3>Game library</h3><p className="muted">Select a game workspace. First-party game runtimes are added as individual deliverables.</p></div></div><div className="game-grid library-grid">{games.map(item => <GameCard key={item.id} game={item} onSelect={() => setSelectedGame(item.id)} selected={selectedGame === item.id}/>)}</div>{playing && selectedGame === "neon-drift" ? <NeonDrift onExit={() => setPlaying(false)} profile={controller.profile} multiplayerSessionId={multiplayerGameKey === "neon-drift" ? multiplayerSessionId : null} multiplayerRole={multiplayerRole}/> : playing && selectedGame === "orbit-breaker" ? <OrbitBreaker onExit={() => setPlaying(false)} profile={controller.profile} multiplayerSessionId={multiplayerGameKey === "orbit-breaker" ? multiplayerSessionId : null} multiplayerRole={multiplayerRole}/> : <div className="game-detail"><div><span className="eyebrow">SELECTED EXPERIENCE</span><h3>{game.name}</h3><p>{game.description}</p><span className="tag">{game.genre}</span><span className="tag">{game.mode}</span></div><div className="game-detail-actions"><button className="primary-button" onClick={() => setPlaying(true)}><Play size={16} fill="currentColor"/> Launch game</button></div></div>}</section>}
      {tab === "multiplayer" && <MultiplayerHub onSessionChange={handleMultiplayerSession} onBroadcastRoomChange={handleBroadcastRoomChange}/>}
      {tab === "broadcast" && (embedded ? (
        <section className="page">
          <div className="section-heading">
            <div><span className="eyebrow">TIKORA LIVE CONNECTION</span><h3>Shared gaming broadcast</h3><p className="muted">GameWave is attached to TIKORA's active gaming LIVE session.</p></div>
            <span className="status-live"><span className="pulse-dot"/> TIKORA SESSION</span>
          </div>
          {liveSession ? (
            <div className="settings-panel">
              <div className="section-heading">
                <div><span className="eyebrow">EXISTING LIVE ROOM</span><h3>{liveSession.title}</h3></div>
                <span className={liveSession.room?.state === "connected" ? "active-label" : "muted"}>{String(liveSession.room?.state ?? "disconnected").toUpperCase()}</span>
              </div>
              <div className="capability-row"><span>Room</span><code>{liveSession.roomName || liveSession.id}</code></div>
              <div className="capability-row"><span>Host</span><b>{liveSession.hostName}</b></div>
              <div className="capability-row"><span>Role</span><b>{liveSession.role.replace("_", " ")}</b></div>
              <div className="capability-row"><span>Publishing permission</span><b>{liveSession.canPublish ? "Granted by TIKORA" : "Not granted"}</b></div>
              <div className="source-note"><ShieldCheck size={17}/><span>GameWave reuses this TIKORA-owned session. It does not create a second LiveKit room, request another publish token, or publish duplicate camera, microphone, or gameplay tracks. TIKORA remains responsible for media, permissions, reconnects and ending the broadcast.</span></div>
              <button className="primary-button" onClick={onReturnToLive}>Return to TIKORA LIVE stage</button>
            </div>
          ) : (
            <div className="settings-panel">
              <h3>No active TIKORA gaming LIVE session</h3>
              <p className="muted">Start a broadcast from TIKORA Go LIVE → Game livestream → Start LIVE. GameWave will attach to that session automatically.</p>
              <button className="secondary-button" onClick={onReturnToLive}>Back to TIKORA</button>
            </div>
          )}
        </section>
      ) : (
        <section className="page">
          <div className="section-heading"><div><span className="eyebrow">CREATOR CONTROL ROOM</span><h3>Broadcast studio</h3><p className="muted">Local device capture controls. Starting capture does not publish a stream or transmit media.</p></div><span className="status-live"><span className="pulse-dot"/> LOCAL STUDIO</span></div>
          <div className="studio-grid">
            <div className="preview-panel">
              <div className="preview-head"><b>STAGE PREVIEW</b><span>{screen ? "SCREEN CAPTURE ACTIVE" : "AWAITING SOURCE"}</span></div>
              <div className="preview-stage">{screen ? <video ref={previewRef} autoPlay muted playsInline/> : <div className="empty-preview"><MonitorUp size={42}/><b>Your stage, your rules.</b><span>Start a screen capture to preview your gameplay here.</span></div>}</div>
              <div className="preview-foot"><span><span className={screen ? "pulse-dot" : "idle-dot"}/>{screen ? "Capture active locally" : "No active source"}</span><button className="small-button" onClick={() => { screen?.stop(); setScreen(null); }}>Stop capture</button></div>
            </div>
            <div className="source-panel">
              <h4>MEDIA SOURCES</h4>
              <button className="source-row" onClick={beginScreen}><span className="source-icon"><MonitorUp/></span><span><b>Share screen</b><small>Choose a screen, window, or tab; enable audio if offered</small></span>{screen ? <span className="active-label">ACTIVE</span> : <ChevronRight/>}</button>
              <button className="source-row" onClick={beginAV}><span className="source-icon"><Video/></span><span><b>Camera & microphone</b><small>{av ? "Local devices active" : "Request device permission"}</small></span>{av ? <span className="active-label">ACTIVE</span> : <ChevronRight/>}</button>
              <div className="source-note"><ShieldCheck size={17}/><span>Capture stays local in this foundation. No broadcast starts until a streaming provider and server-side authorization are configured.</span></div>
              {av && <button className="secondary-button full-width" onClick={() => { av.stop(); setAv(null); }}><Square size={15}/> Stop camera & mic</button>}
            </div>
          </div>
          <BroadcastSessionControl roomId={broadcastRoomId} isHost={broadcastRoomIsHost}/>
          <LiveKitBroadcastRoom roomId={broadcastRoomId} isHost={broadcastRoomIsHost} programStream={programStream}/>
          <BroadcastProgramStage screen={screen?.stream ?? null} av={av?.stream ?? null} onProgramStream={setProgramStream}/>
          <BroadcastRecorder program={programStream} screen={screen?.stream ?? null} av={av?.stream ?? null}/>
          <div className="section-heading"><div><span className="eyebrow">STAGE COMPOSITION</span><h3>Choose a layout</h3></div></div>
          <div className="layout-grid">{(["immersive","pip","broadcast","multiplayer","custom"] as LayoutMode[]).map(mode => <button key={mode} className={layout === mode ? "layout-card selected" : "layout-card"} onClick={() => setLayout(mode)}><div className={"layout-preview " + mode}><i/><i/><i/></div><b>{mode === "pip" ? "Picture in picture" : mode[0].toUpperCase()+mode.slice(1)}</b><small>{mode === "immersive" ? "Gameplay first" : mode === "pip" ? "Gameplay with camera overlay" : mode === "broadcast" ? "Creator-focused stage" : mode === "multiplayer" ? "Multi-player composition" : "Arrange your own stage"}</small></button>)}</div>
        </section>
      ))}
      {tab === "layouts" && <LayoutStudio/>}
      {tab === "settings" && <section className="page"><div className="section-heading"><div><span className="eyebrow">YOUR EXPERIENCE</span><h3>Preferences & devices</h3></div></div><div className="settings-panel"><h4>Connected controllers</h4>{gamepads.length ? gamepads.map(pad => <div className="device-row" key={pad.index}><Gamepad2/><div><b>{pad.id}</b><small>Index {pad.index} · {pad.mapping} mapping · {pad.buttonsPressed} buttons pressed</small></div><span className="active-label">CONNECTED</span></div>) : <p className="muted">No controller detected. Connect a USB or Bluetooth gamepad and press any button. Browser support varies by device.</p>}<div className="divider"/><ControllerSettings profile={controller.profile} update={controller.update} reset={controller.reset} gamepads={gamepads}/><div className="divider"/><h4>Platform capabilities</h4>{Object.entries(capabilities).map(([key,value]) => <div className="capability-row" key={key}><span>{key.replace(/([A-Z])/g," $1")}</span><span className={value === true || value === "available" ? "active-label" : "muted"}>{String(value)}</span></div>)}</div></section>}
      <footer className="footer"><span>GAMEWAVE <span className="muted">· {embedded ? "TIKORA feature" : "Standalone foundation"}</span></span><span>Capabilities are permission-gated and platform-dependent.</span></footer>
    </main>
  </div>;
}

function StatusCard({icon,title,value,detail,good}:{icon:ReactNode;title:string;value:string;detail:string;good:boolean}) {
  return <div className="stat-card"><div className="stat-top"><span className="stat-icon">{icon}</span><span className={good ? "tiny-status good" : "tiny-status"}>{good ? "AVAILABLE" : "LIMITED"}</span></div><b className="stat-value">{value}</b><strong>{title}</strong><small>{detail}</small></div>;
}

function GameCard({game,onSelect,selected=false}:{game:typeof games[number];onSelect:()=>void;selected?:boolean}) {
  return <button className={`game-card ${game.color} ${selected ? "chosen" : ""}`} onClick={onSelect}><div className="game-art"><div className="art-orb"/><Gamepad2 size={48}/><span className="game-type">{game.genre}</span></div><div className="game-info"><div><b>{game.name}</b><small>{game.mode}</small></div><ChevronRight size={18}/></div></button>;
}