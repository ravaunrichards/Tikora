import { useEffect, useMemo, useState } from "react";
import { Camera, Gamepad2, MessageSquare, MonitorPlay, RotateCcw, Save, Users } from "lucide-react";
import { publishLayoutProfile } from "../lib/layout-profile";

type Tile = "game" | "camera" | "chat" | "players";
type Profile = { name: string; preset: string; tiles: Tile[]; hidden: Tile[] };
const storageKey = "gamewave.layout-profiles.v1";
const defaults: Profile[] = [
  { name: "Gameplay focus", preset: "gameplay", tiles: ["game", "camera", "chat", "players"], hidden: ["chat", "players"] },
  { name: "Creator picture-in-picture", preset: "pip", tiles: ["game", "camera", "chat", "players"], hidden: ["chat", "players"] },
  { name: "Community split", preset: "split", tiles: ["game", "camera", "chat", "players"], hidden: [] },
];
const labels: Record<Tile, string> = { game: "Gameplay", camera: "Camera", chat: "Chat", players: "Players" };
const descriptions: Record<Tile, string> = {
  game: "Primary gameplay canvas",
  camera: "Creator camera overlay",
  chat: "Live community chat panel",
  players: "Guest and participant panel",
};
const icons = { game: Gamepad2, camera: Camera, chat: MessageSquare, players: Users };

function readProfiles(): Profile[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || !parsed.length) return defaults;
    return parsed.filter((p): p is Profile => !!p && typeof p === "object" &&
      typeof p.name === "string" && typeof p.preset === "string" &&
      Array.isArray(p.tiles) && Array.isArray(p.hidden) &&
      p.tiles.every((t: unknown) => ["game", "camera", "chat", "players"].includes(String(t))) &&
      p.hidden.every((t: unknown) => ["game", "camera", "chat", "players"].includes(String(t))));
  } catch { return defaults; }
}

export default function LayoutStudio() {
  const [profiles, setProfiles] = useState<Profile[]>(readProfiles);
  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState<Tile | null>(null);
  const profile = profiles[Math.min(active, profiles.length - 1)] ?? defaults[0];
  const visible = useMemo(() => profile.tiles.filter(tile => !profile.hidden.includes(tile)), [profile]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(profiles)); } catch { /* storage may be disabled */ }
    const activeProfile = profiles[Math.min(active, profiles.length - 1)] ?? defaults[0];
    publishLayoutProfile(activeProfile);
  }, [profiles, active]);

  function patch(next: Partial<Profile>) {
    setProfiles(current => current.map((item, index) => index === active ? { ...item, ...next } : item));
  }
  function toggle(tile: Tile) {
    const hidden = profile.hidden.includes(tile)
      ? profile.hidden.filter(item => item !== tile)
      : [...profile.hidden, tile];
    if (tile === "game" && hidden.includes("game")) return;
    patch({ hidden });
  }
  function move(target: Tile) {
    if (!dragging || dragging === target) return;
    const tiles = [...profile.tiles];
    const from = tiles.indexOf(dragging), to = tiles.indexOf(target);
    if (from < 0 || to < 0) return;
    tiles.splice(from, 1);
    tiles.splice(to, 0, dragging);
    patch({ tiles });
    setDragging(null);
  }
  function saveAs() {
    const name = window.prompt("Name this layout profile", "My layout");
    if (!name?.trim()) return;
    const copy = { ...profile, name: name.trim().slice(0, 32) };
    setProfiles(current => [...current, copy]);
    setActive(profiles.length);
  }
  function remove() {
    if (profiles.length <= 1) return;
    setProfiles(current => current.filter((_, index) => index !== active));
    setActive(Math.max(0, active - 1));
  }
  function reset() {
    setProfiles(defaults);
    setActive(0);
  }

  return <section className="page layout-studio">
    <div className="section-heading">
      <div><span className="eyebrow">PERSONALIZE YOUR STAGE</span><h3>Layout editor</h3><p className="muted">Arrange your broadcast panels, choose a composition, and save reusable local profiles.</p></div>
      <span className="status-live">LOCAL PROFILE STORAGE</span>
    </div>
    <div className="layout-editor-grid">
      <aside className="layout-editor-controls">
        <h4>LAYOUT PROFILES</h4>
        <div className="profile-picker">{profiles.map((item, index) =>
          <button key={index} className={active === index ? "layout-profile active" : "layout-profile"} onClick={() => setActive(index)}>
            <span>{item.name}</span><small>{item.hidden.length ? 4 - item.hidden.length : 4} visible panels</small>
          </button>
        )}</div>
        <div className="layout-control-actions"><button className="primary-button" onClick={saveAs}><Save size={14}/> Save as new</button><button className="small-button" onClick={remove} disabled={profiles.length <= 1}>Delete</button></div>
        <div className="divider"/>
        <h4>STAGE PANELS</h4>
        {(["game","camera","chat","players"] as Tile[]).map(tile => {
          const Icon = icons[tile];
          return <label className="layout-toggle" key={tile}><span className="layout-toggle-icon"><Icon size={15}/></span><span><b>{labels[tile]}</b><small>{descriptions[tile]}</small></span><input type="checkbox" checked={!profile.hidden.includes(tile)} disabled={tile === "game"} onChange={() => toggle(tile)}/></label>;
        })}
        <div className="divider"/>
        <h4>COMPOSITION PRESETS</h4>
        <div className="preset-grid">{[
          ["gameplay","Gameplay focus"],["pip","Picture-in-picture"],["split","Equal split"],["community","Community stage"]
        ].map(([id,label]) => <button key={id} className={profile.preset === id ? "preset-button selected" : "preset-button"} onClick={() => patch({ preset: id })}>{label}</button>)}</div>
        <button className="secondary-button full-width" onClick={reset}><RotateCcw size={14}/> Restore defaults</button>
      </aside>
      <div className="layout-editor-preview">
        <div className="layout-editor-toolbar"><div><b>LIVE STAGE PREVIEW</b><small>Drag panels to change their order</small></div><span>{visible.length} PANELS ACTIVE</span></div>
        <div className={"layout-canvas preset-" + profile.preset}>
          {visible.map(tile => {
            const Icon = icons[tile];
            return <div key={tile} draggable onDragStart={() => setDragging(tile)} onDragOver={event => event.preventDefault()} onDrop={() => move(tile)} onDragEnd={() => setDragging(null)} className={"layout-tile tile-" + tile + (dragging === tile ? " dragging" : "")}>
              <div className="layout-tile-head"><span><Icon size={14}/>{labels[tile]}</span><small>DRAG TO REORDER</small></div>
              <div className="layout-tile-content">{tile === "game" ? <><MonitorPlay size={38}/><b>Gameplay source</b><small>Game or screen capture appears here</small></> : tile === "camera" ? <><Camera size={30}/><b>Camera source</b><small>Camera preview appears here</small></> : tile === "chat" ? <><MessageSquare size={24}/><b>Community chat</b><small>Messages appear during a live session</small></> : <><Users size={26}/><b>Guest panel</b><small>Host and connected players</small></>}</div>
            </div>;
          })}
        </div>
        <p className="layout-editor-note">This editor saves profiles in this browser only. Server-synced profiles, per-scene transitions, exact drag positioning, resizing, and multi-device sync are still release work.</p>
      </div>
    </div>
  </section>;
}
