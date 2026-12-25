import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { Radio, Wifi, WifiOff } from "lucide-react";
import { useGameWaveAuth } from "../hooks/useGameWaveAuth";
import { gameWaveSupabase } from "../lib/supabase";

type Props = {
  roomId: string | null;
  isHost: boolean;
  programStream: MediaStream | null;
};

type JoinResponse = {
  error?: string;
  provider?: string;
  serverUrl?: string;
  roomName?: string;
  token?: string;
  canPublish?: boolean;
};

export default function LiveKitBroadcastRoom({ roomId, isHost, programStream }: Props) {
  const { session } = useGameWaveAuth();
  const roomRef = useRef<Room | null>(null);
  const publishedTracksRef = useRef<MediaStreamTrack[]>([]);
  const remoteRef = useRef<HTMLDivElement>(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Not connected to a live broadcast.");
  const [remoteCount, setRemoteCount] = useState(0);

  useEffect(() => () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) void room.disconnect();
    publishedTracksRef.current.forEach(track => track.stop());
    publishedTracksRef.current = [];
  }, []);

  async function connect() {
    if (!gameWaveSupabase || !session || !roomId) {
      setStatus("Sign in and join a GameWave room before connecting.");
      return;
    }
    if (isHost && !programStream?.getVideoTracks().some(track => track.readyState === "live")) {
      setStatus("Start screen capture or camera and wait for the composed program stage before going live.");
      return;
    }
    setBusy(true);
    setStatus("Requesting a short-lived, role-scoped LiveKit token…");
    try {
      const { data, error } = await gameWaveSupabase.functions.invoke("gamewave-broadcast", {
        body: { action: "join", roomId }
      });
      if (error) throw new Error(error.message || "Could not request LiveKit access.");
      const credentials = data as JoinResponse;
      if (!credentials?.token || !credentials.serverUrl || !credentials.roomName) {
        throw new Error(credentials?.error === "livekit_not_configured"
          ? "LiveKit is not configured on the GameWave server. Add LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET to server-side secrets."
          : credentials?.error ?? "The broadcast service did not return valid LiveKit credentials.");
      }

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        disconnectOnPageLeave: true
      });
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
        const element = track.attach();
        element.dataset.participant = participant.identity;
        if (element instanceof HTMLVideoElement) {
          element.autoplay = true;
          element.playsInline = true;
          element.style.width = "100%";
          element.style.maxHeight = "420px";
          element.style.objectFit = "contain";
        }
        remoteRef.current?.appendChild(element);
      });
      room.on(RoomEvent.TrackUnsubscribed, track => {
        track.detach().forEach(element => element.remove());
      });
      room.on(RoomEvent.ParticipantConnected, () => setRemoteCount(room.remoteParticipants.size));
      room.on(RoomEvent.ParticipantDisconnected, () => setRemoteCount(room.remoteParticipants.size));
      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setRemoteCount(0);
        remoteRef.current?.replaceChildren();
        publishedTracksRef.current.forEach(track => track.stop());
        publishedTracksRef.current = [];
        setStatus("Disconnected from the LiveKit room.");
        roomRef.current = null;
      });

      await room.connect(credentials.serverUrl, credentials.token);
      if (credentials.canPublish) {
        if (!programStream) throw new Error("The composed program stream is unavailable.");
        const tracks = programStream.getTracks().filter(track => track.readyState === "live");
        if (!tracks.some(track => track.kind === "video")) throw new Error("A live video track is required to publish.");
        for (let index = 0; index < tracks.length; index++) {
          const sourceTrack = tracks[index];
          const track = sourceTrack.clone();
          try {
            await room.localParticipant.publishTrack(track, {
              name: track.kind === "video" ? "gamewave-program-video" : "gamewave-program-audio-" + index,
              source: track.kind === "video" ? Track.Source.ScreenShare : Track.Source.Microphone
            });
            publishedTracksRef.current.push(track);
          } catch (error) {
            track.stop();
            throw error;
          }
        }
        setStatus("LiveKit connected. Your composed program is publishing; viewers can subscribe.");
      } else {
        setStatus("Connected as a viewer. Waiting for the host's live program.");
      }
      setConnected(true);
      setRemoteCount(room.remoteParticipants.size);
    } catch (error) {
      const room = roomRef.current;
      roomRef.current = null;
      if (room) await room.disconnect();
      publishedTracksRef.current.forEach(track => track.stop());
      publishedTracksRef.current = [];
      setConnected(false);
      setStatus(error instanceof Error ? error.message : "LiveKit connection failed.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await roomRef.current?.disconnect();
      roomRef.current = null;
      publishedTracksRef.current.forEach(track => track.stop());
      publishedTracksRef.current = [];
      remoteRef.current?.replaceChildren();
      setConnected(false);
      setRemoteCount(0);
      setStatus("Disconnected. Local capture remains under your control.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="settings-panel" aria-labelledby="livekit-broadcast-title" style={{ marginTop: 20 }}>
    <div className="section-heading">
      <div><span className="eyebrow">LIVE MEDIA TRANSPORT</span><h3 id="livekit-broadcast-title">LiveKit broadcast</h3></div>
      <span className="secure-pill">{connected ? <Wifi size={14}/> : <WifiOff size={14}/>} {connected ? "Connected" : "Offline"}</span>
    </div>
    <p className="muted">{isHost
      ? "After preparing broadcast authorization above, connect to publish the composed program. Your host token can publish and subscribe."
      : "Join the active host broadcast as a viewer. Player and spectator tokens are subscribe-only."}</p>
    <div ref={remoteRef} aria-label="Remote live broadcast media" style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", minHeight: 90, background: "rgba(0,0,0,.18)", borderRadius: 10, padding: 10 }}>
      {!connected && <span className="muted">Remote broadcast media appears here after connecting.</span>}
    </div>
    <div className="session-actions" style={{ marginTop: 12 }}>
      <span>{remoteCount} other participant{remoteCount === 1 ? "" : "s"}</span>
      {connected
        ? <button type="button" className="small-button" onClick={() => void disconnect()} disabled={busy}>Disconnect</button>
        : <button type="button" className="primary-button" onClick={() => void connect()} disabled={busy || !roomId || !session}>{busy ? "Connecting…" : isHost ? <><Radio size={15}/> Connect and publish</> : <><Wifi size={15}/> Join live broadcast</>}</button>}
    </div>
    <p role="status" aria-live="polite" className="muted">{status}</p>
  </section>;
}
