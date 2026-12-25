import { useCallback, useEffect, useRef, useState } from "react";
import { submitGameInput, readLatestGameState, type GameWaveStateSnapshot } from "../lib/game-state";

export type GameWaveSyncConnection = "idle" | "connecting" | "connected" | "reconnecting";

export function useGameWaveSessionSync<T extends Record<string, unknown> = Record<string, unknown>>(
  sessionId: string | null,
  enabled = true,
  canSubmitInput = true
) {
  const [snapshot, setSnapshot] = useState<GameWaveStateSnapshot<T> | null>(null);
  const [connectionState, setConnectionState] = useState<GameWaveSyncConnection>("idle");
  const [sessionStatus, setSessionStatus] = useState("unknown");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const lastSequence = useRef(0);
  const lastReadSequence = useRef(0);
  const sessionRef = useRef(sessionId);
  const publishQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (sessionRef.current !== sessionId) {
      sessionRef.current = sessionId;
      lastSequence.current = 0;
      lastReadSequence.current = 0;
      setSnapshot(null);
      setReady(false);
      setError("");
      setSessionStatus("unknown");
    }
    if (!sessionId || !enabled) {
      setConnectionState("idle");
      setReady(false);
      return;
    }

    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let delay = 750;
    setConnectionState("connecting");

    const poll = async () => {
      controller = new AbortController();
      try {
        const result = await readLatestGameState<T>(sessionId, lastReadSequence.current, controller.signal);
        if (disposed) return;
        setSessionStatus(result.status);
        if (result.snapshot && result.snapshot.sequence > lastReadSequence.current) {
          lastReadSequence.current = result.snapshot.sequence;
          lastSequence.current = Math.max(lastSequence.current, result.snapshot.sequence);
          setSnapshot(result.snapshot);
        }
        setReady(true);
        setError("");
        setConnectionState("connected");
        delay = 750;
      } catch (cause) {
        if (disposed || (cause instanceof DOMException && cause.name === "AbortError")) return;
        setConnectionState("reconnecting");
        setError(cause instanceof Error ? cause.message : "Game state sync failed.");
        delay = Math.min(Math.max(delay * 2, 1000), 5000);
      } finally {
        if (!disposed) timer = setTimeout(poll, delay);
      }
    };

    void poll();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
    };
  }, [sessionId, enabled]);

  const submitInput = useCallback(async (direction: -1 | 0 | 1) => {
    if (!sessionId || !enabled) throw new Error("Game state sync is not active.");
    if (!canSubmitInput) throw new Error("Spectators cannot submit gameplay input.");
    if (!ready) throw new Error("Game state sync is still establishing the latest sequence.");
    const write = publishQueue.current.then(() => submitGameInput(sessionId, direction));
    publishQueue.current = write.then(() => undefined, () => undefined);
    try {
      const result = await write;
      lastSequence.current = Math.max(lastSequence.current, result.sequence);
      return result;
    } catch (cause) {
      setConnectionState("reconnecting");
      throw cause;
    }
  }, [sessionId, enabled, ready, canSubmitInput]);

  return { snapshot, connectionState, sessionStatus, error, ready, submitInput };
}
