import { useCallback, useEffect, useState } from "react";
import { Radio, ShieldCheck, Square } from "lucide-react";
import { useGameWaveAuth } from "../hooks/useGameWaveAuth";
import { gameWaveSupabase } from "../lib/supabase";

type BroadcastSession = {
  id: string;
  roomId: string;
  status: "prepared" | "ended" | "expired" | "failed";
  expiresAt: string;
  createdAt: string;
};

type Props = { roomId: string | null; isHost: boolean };

export default function BroadcastSessionControl({ roomId, isHost }: Props) {
  const { session, loading, configured } = useGameWaveAuth();
  const [broadcast, setBroadcast] = useState<BroadcastSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const invoke = useCallback(async (action: "prepare" | "status" | "end", broadcastSessionId?: string) => {
    if (!gameWaveSupabase || !roomId) throw new Error("Connect the GameWave backend and join a room first.");
    const { data, error } = await gameWaveSupabase.functions.invoke("gamewave-broadcast", {
      body: { action, roomId, ...(broadcastSessionId ? { broadcastSessionId } : {}) }
    });
    if (error) throw new Error(error.message || "Broadcast authorization request failed.");
    if (!data || typeof data !== "object") throw new Error("The broadcast service returned an invalid response.");
    return data as { session?: BroadcastSession | null; error?: string; publishReady?: boolean };
  }, [roomId]);

  const refresh = useCallback(async () => {
    if (!roomId || !isHost || !session || !configured) {
      setBroadcast(null);
      return;
    }
    try {
      const result = await invoke("status");
      setBroadcast(result.session ?? null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not check broadcast authorization.");
    }
  }, [configured, invoke, isHost, roomId, session]);

  useEffect(() => {
    setBroadcast(null);
    setMessage("");
    void refresh();
  }, [refresh]);

  async function prepare() {
    setBusy(true);
    setMessage("");
    try {
      const result = await invoke("prepare");
      if (!result.session) throw new Error(result.error ?? "The server did not create a broadcast session.");
      setBroadcast(result.session);
      setMessage("Host authorization prepared for 15 minutes. Connect to LiveKit to publish; preparing authorization alone does not start a live stream.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not prepare broadcast authorization.");
    } finally {
      setBusy(false);
    }
  }

  async function end() {
    if (!broadcast) return;
    setBusy(true);
    setMessage("");
    try {
      await invoke("end", broadcast.id);
      setBroadcast(null);
      setMessage("Broadcast authorization ended. No media provider was publishing.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not end broadcast authorization.");
    } finally {
      setBusy(false);
    }
  }

  const expiry = broadcast ? new Date(broadcast.expiresAt).toLocaleTimeString() : "";

  return <section className="settings-panel broadcast-auth-panel" aria-labelledby="broadcast-auth-title">
    <div className="section-heading">
      <div><span className="eyebrow">SERVER-SIDE SESSION</span><h3 id="broadcast-auth-title">Broadcast authorization</h3></div>
      <span className="secure-pill"><ShieldCheck size={14}/> Host protected</span>
    </div>
    {!configured && <p className="muted">Connect the standalone GameWave Supabase project to enable server-side broadcast authorization.</p>}
    {configured && loading && <p className="muted">Checking GameWave sign-in…</p>}
    {configured && !loading && !session && <p className="muted">Sign in to GameWave in the Multiplayer hub before preparing a broadcast session.</p>}
    {session && !roomId && <p className="muted">Create or join a GameWave room in Multiplayer to prepare its broadcast session.</p>}
    {session && roomId && !isHost && <p className="muted">Only the active room host can prepare or end broadcast authorization.</p>}
    {session && roomId && isHost && <>
      <p className="muted">Creates a private, 15-minute host authorization lease. This is not a live stream and contains no provider token.</p>
      {broadcast ? <div className="created-room">
        <small>AUTHORIZED SESSION · {broadcast.status.toUpperCase()}</small>
        <code>{broadcast.id}</code>
        <small>Expires at {expiry}</small>
        <div className="session-actions"><span>Provider · LiveKit (server-side)</span><button type="button" className="small-button" onClick={() => void refresh()} disabled={busy}>Refresh</button><button type="button" className="small-button" onClick={() => void end()} disabled={busy}><Square size={13}/> End authorization</button></div>
      </div> : <button type="button" className="primary-button" onClick={() => void prepare()} disabled={busy}><Radio size={15}/> Prepare broadcast authorization</button>}
    </>}
    <div className="source-note"><ShieldCheck size={16}/><span>Server checks the signed-in user, room ownership and active host membership. Provider credentials and publish tokens are never sent to the browser.</span></div>
    {message && <p role="status" aria-live="polite" className="muted">{message}</p>}
  </section>;
}
