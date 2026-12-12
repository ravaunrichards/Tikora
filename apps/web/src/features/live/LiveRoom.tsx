import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Room, RoomEvent, type Participant } from "livekit-client";
import { LiveChat } from "./LiveChat";

type JoinResponse = {
  serverUrl: string;
  token: string;
  role: "host" | "cohost" | "guest" | "moderator" | "viewer";
  canPublish: boolean;
  broadcastMode: "video_audio" | "audio_only" | "gaming";
  cohostLayout: "grid_2" | "grid_3" | "grid_4" | "versus_1v1" | "versus_2v2";
  hostUserId: string;
  userId: string;
  cohostTeams: { user_id: string; team_side: "team_a" | "team_b" | null }[];
};

function ParticipantTile({ participant }: { participant: Participant }) {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const videoTrack = [...participant.videoTrackPublications.values()].find(publication => publication.track)?.track ?? null;
  const audioTrack = [...participant.audioTrackPublications.values()].find(publication => publication.track)?.track ?? null;

  useEffect(() => {
    if (videoTrack && videoElement) videoTrack.attach(videoElement);
    if (audioTrack && audioElement) audioTrack.attach(audioElement);
    return () => {
      if (videoTrack && videoElement) videoTrack.detach(videoElement);
      if (audioTrack && audioElement) audioTrack.detach(audioElement);
    };
  }, [videoTrack, audioTrack, videoElement, audioElement]);

  const hasVideo = Boolean(videoTrack);
  return <article className="live-room-tile">
    <video ref={setVideoElement} autoPlay playsInline muted={participant.isLocal} className={hasVideo ? "live-room-video" : "live-room-video hidden"} />
    <audio ref={setAudioElement} autoPlay muted={participant.isLocal} />
    {!hasVideo && <div className="live-room-avatar">{participant.identity.slice(0, 1).toUpperCase()}</div>}
    <span className="live-room-name">{participant.identity}{participant.isLocal ? " · You" : ""}</span>
  </article>;
}

export function LiveRoom({
  client,
  sessionId,
  onLeave
}: {
  client: SupabaseClient;
  sessionId: string;
  onLeave: () => void;
}) {
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [joinInfo, setJoinInfo] = useState<JoinResponse | null>(null);
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(true);
  const [sharingScreen, setSharingScreen] = useState(false);

  useEffect(() => {
    let disposed = false;
    let activeRoom: Room | null = null;

    async function connect() {
      setConnecting(true);
      setError("");
      const { data, error: tokenError } = await client.functions.invoke<JoinResponse>("livekit-token", {
        body: { session_id: sessionId }
      });
      if (tokenError || !data?.token || !data.serverUrl) {
        if (!disposed) {
          setError(tokenError?.message ?? "The LIVE join service did not return a valid token.");
          setConnecting(false);
        }
        return;
      }
      if (disposed) return;
      setJoinInfo(data);

      const nextRoom = new Room({ adaptiveStream: true, dynacast: true });
      activeRoom = nextRoom;
      setRoom(nextRoom);
      const refresh = () => {
        if (disposed) return;
        const all = [nextRoom.localParticipant, ...nextRoom.remoteParticipants.values()];
        if (data.cohostLayout === "versus_2v2") {
          const teams = new Map(data.cohostTeams.map(item => [item.user_id, item.team_side]));
          const rank = (participant: Participant) => participant.identity === data.hostUserId
            ? 0
            : teams.get(participant.identity) === "team_a" ? 1 : 2;
          all.sort((left, right) => rank(left) - rank(right));
        }
        setParticipants(all);
      };
      nextRoom
        .on(RoomEvent.ParticipantConnected, refresh)
        .on(RoomEvent.ParticipantDisconnected, refresh)
        .on(RoomEvent.TrackSubscribed, refresh)
        .on(RoomEvent.TrackUnsubscribed, refresh)
        .on(RoomEvent.LocalTrackPublished, refresh)
        .on(RoomEvent.LocalTrackUnpublished, refresh)
        .on(RoomEvent.Disconnected, () => {
          if (!disposed) setError("You have been disconnected from this LIVE.");
        });

      try {
        await nextRoom.connect(data.serverUrl, data.token);
        if (disposed) {
          await nextRoom.disconnect();
          return;
        }
        if (data.canPublish) {
          if (data.broadcastMode !== "audio_only") {
            try { await nextRoom.localParticipant.setCameraEnabled(true); }
            catch { setError("Camera permission was not granted. You can still listen and participate in chat."); }
          }
          try { await nextRoom.localParticipant.setMicrophoneEnabled(true); }
          catch { setError("Microphone permission was not granted. You can still watch this LIVE."); }
        }
        refresh();
      } catch (connectError) {
        setError(connectError instanceof Error ? connectError.message : "Unable to connect to LIVE.");
        await nextRoom.disconnect();
        if (data.role === "cohost") {
          await client.rpc("tikora_leave_live_cohost", { p_session_id: sessionId });
        }
      } finally {
        if (!disposed) setConnecting(false);
      }
    }

    void connect();
    return () => {
      disposed = true;
      if (activeRoom) void activeRoom.disconnect();
    };
  }, [client, sessionId]);

  async function leave() {
    if (room) await room.disconnect();
    if (joinInfo?.role === "cohost") {
      const { error: leaveError } = await client.rpc("tikora_leave_live_cohost", { p_session_id: sessionId });
      if (leaveError) setError(leaveError.message);
    }
    onLeave();
  }

  async function toggleScreenShare() {
    if (!room || joinInfo?.broadcastMode !== "gaming" || !joinInfo.canPublish) return;
    try {
      await room.localParticipant.setScreenShareEnabled(!sharingScreen);
      setSharingScreen(value => !value);
    } catch (shareError) {
      setError(shareError instanceof Error ? shareError.message : "Screen sharing could not start.");
    }
  }

  // The active room is captured by the connection effect; keep the control
  // surface read-only until the connection is established.
  if (connecting) return <section className="live-room-shell"><p>Connecting to LIVE…</p><button type="button" onClick={onLeave}>Cancel</button></section>;

  return <section className="live-room-shell">
    <header className="live-room-header"><div><p className="eyebrow">TIKORA LIVE · {joinInfo?.broadcastMode?.replace("_", " ").toUpperCase()}</p><h2>Live broadcast</h2><p className="muted">Signed in as {joinInfo?.role ?? "viewer"}</p></div><button type="button" onClick={() => void leave()}>Leave LIVE</button></header>
    {error && <p className="form-message" role="status">{error}</p>}
    <div className={`live-room-stage layout-${joinInfo?.cohostLayout ?? "grid_2"}`}>{participants.map(participant => <ParticipantTile key={participant.identity} participant={participant} />)}</div>
    {joinInfo?.broadcastMode === "gaming" && joinInfo.canPublish && <button type="button" onClick={() => void toggleScreenShare()}>{sharingScreen ? "Stop screen sharing" : "Share screen"}</button>}
    {joinInfo && <LiveChat client={client} sessionId={sessionId} userId={joinInfo.userId} />}
    <p className="muted">Camera and microphone permissions are requested by your browser. A host, co-host or multi-guest can publish; viewers can only watch and listen.</p>
  </section>;
}
