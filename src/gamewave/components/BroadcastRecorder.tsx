import { useEffect, useRef, useState } from "react";

type Props = { program?: MediaStream | null; screen: MediaStream | null; av: MediaStream | null };

export default function BroadcastRecorder({ program, screen, av }: Props) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const downloadUrlRef = useRef<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedBytes, setRecordedBytes] = useState(0);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      if (startedAtRef.current !== null) setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
  }, []);

  function start() {
    setError("");
    if (typeof MediaRecorder === "undefined") {
      setError("Local recording is not supported by this browser.");
      return;
    }
    const programVideoTracks = program?.getVideoTracks().filter(track => track.readyState === "live") ?? [];
    const videoTracks = screen?.getVideoTracks().filter(track => track.readyState === "live") ?? [];
    const cameraTracks = av?.getVideoTracks().filter(track => track.readyState === "live") ?? [];
    const audioTracks = program
      ? program.getAudioTracks().filter(track => track.readyState === "live")
      : av?.getAudioTracks().filter(track => track.readyState === "live") ?? [];
    const selectedVideo = programVideoTracks.length ? programVideoTracks : videoTracks.length ? videoTracks : cameraTracks;
    if (!selectedVideo.length) {
      setError("Start screen capture or camera capture before recording.");
      return;
    }
    const combined = new MediaStream([...selectedVideo, ...audioTracks]);
    const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const selectedMime = candidates.find(type => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder = selectedMime ? new MediaRecorder(combined, { mimeType: selectedMime }) : new MediaRecorder(combined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to initialize local recording.");
      return;
    }
    chunksRef.current = [];
    setElapsedSeconds(0);
    setRecordedBytes(0);
    startedAtRef.current = Date.now();
    if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
    downloadUrlRef.current = null;
    setDownloadUrl("");
    setMimeType(recorder.mimeType || selectedMime || "video/webm");
    recorder.ondataavailable = event => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
        setRecordedBytes(total => total + event.data.size);
      }
    };
    const stopOnEnded = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };
    const detachTrackListeners = () => {
      selectedVideo.forEach(track => track.removeEventListener("ended", stopOnEnded));
    };
    recorder.onerror = () => {
      setError("The browser reported a recording error. Check available storage and source permissions.");
      detachTrackListeners();
      if (recorder.state !== "inactive") {
        try { recorder.stop(); } catch { /* The browser may already have stopped it. */ }
      }
      setRecording(false);
    };
    recorder.onstop = () => {
      detachTrackListeners();
      if (startedAtRef.current !== null) setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      startedAtRef.current = null;
      if (chunksRef.current.length) {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        const url = URL.createObjectURL(blob);
        downloadUrlRef.current = url;
        setDownloadUrl(url);
      }
      setRecording(false);
    };
    selectedVideo.forEach(track => track.addEventListener("ended", stopOnEnded, { once: true }));
    recorderRef.current = recorder;
    try {
      recorder.start(1000);
      setRecording(true);
    } catch (cause) {
      detachTrackListeners();
      startedAtRef.current = null;
      setError(cause instanceof Error ? cause.message : "Unable to start local recording.");
    }
  }

  function stop() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }

  return <section aria-labelledby="local-recording-title" style={{ marginTop: 24, padding: 20, border: "1px solid var(--border, #334155)", borderRadius: 14 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div>
        <h3 id="local-recording-title" style={{ margin: 0 }}>Local recording</h3>
        <p style={{ margin: "6px 0 0", opacity: 0.75 }}>Records the composed program stage when available (screen with optional camera overlay), including its separate microphone audio track. Falls back to screen or camera capture. This is a local recording, not a livestream.</p>
      </div>
      {recording
        ? <button type="button" onClick={stop} aria-label="Stop local recording">Stop recording</button>
        : <button type="button" onClick={start} disabled={!program?.getVideoTracks().some(track => track.readyState === "live") && !screen?.getVideoTracks().some(track => track.readyState === "live") && !av?.getVideoTracks().some(track => track.readyState === "live")}>Start local recording</button>}
    </div>
    <p role="status" aria-live="polite" style={{ marginBottom: 0 }}>{recording ? "Recording locally…" : downloadUrl ? "Recording ready to save." : "Not recording."} · {Math.floor(elapsedSeconds / 60).toString().padStart(2, "0")}:{(elapsedSeconds % 60).toString().padStart(2, "0")} · {(recordedBytes / (1024 * 1024)).toFixed(1)} MB</p>
    {error && <p role="alert">{error}</p>}
    {downloadUrl && <p><a href={downloadUrl} download={`gamewave-recording-${new Date().toISOString().replace(/[:.]/g, "-")}.webm`}>Download recording ({mimeType})</a></p>}
  </section>;
}
