import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Ban, Copy, DoorOpen, Flag, LogOut, Mail, RefreshCw, ShieldCheck, UserX, Users } from "lucide-react";
import { useGameWaveAuth } from "../hooks/useGameWaveAuth";
import { useGameWaveSessionSync } from "../hooks/useGameWaveSessionSync";
import { gameWaveSupabase } from "../lib/supabase";
import {
  createRoom,
  createRoomInvite,
  joinPublicRoom,
  redeemRoomInvite,
  startRoomSession,
  setSessionStatus,
  updateRoomPresence,
  leaveRoom,
  type GameWaveRpcClient,
  type GameWaveRoomVisibility
} from "../lib/multiplayer";

type PublicRoom = {
  id: string;
  name: string;
  game_key: string;
  max_players: number;
  spectator_limit: number;
  created_at: string;
};

const rpcClient = () => gameWaveSupabase as unknown as GameWaveRpcClient;

type RoomReport = {
  id: string;
  reporter_user_id: string;
  reported_user_id: string | null;
  category: string;
  details: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  created_at: string;
};

type RoomBan = {
  id: string;
  user_id: string;
  reason: string;
  created_at: string;
  expires_at: string | null;
};

function isRoomMembershipRevoked(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return message.includes("room_membership_required");
}

export default function MultiplayerHub({ onSessionChange, onBroadcastRoomChange }: { onSessionChange?: (sessionId: string | null, role: string, gameKey: string) => void; onBroadcastRoomChange?: (roomId: string | null, isHost: boolean) => void }) {
  const { session, loading, configured } = useGameWaveAuth();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [roomName, setRoomName] = useState("GameWave room");
  const [roomGameKey, setRoomGameKey] = useState("neon-drift");
  const [visibility, setVisibility] = useState<GameWaveRoomVisibility>("private");
  const [rooms, setRooms] = useState<PublicRoom[]>([]);
  const [inviteToken, setInviteToken] = useState("");
  const [createdRoomId, setCreatedRoomId] = useState("");
  const [isRoomHost, setIsRoomHost] = useState(false);
  const [roomRole, setRoomRole] = useState("member");
  const [activeSessionId, setActiveSessionId] = useState("");
  const [sessionStatus, setSessionStatusState] = useState<"running" | "paused" | "finished" | "aborted" | "">("");
  const [roomPresence, setRoomPresence] = useState<{ user_id: string; label: string; role: string }[]>([]);
  const [reportTargetUserId, setReportTargetUserId] = useState("");
  const [reportCategory, setReportCategory] = useState("disruptive_behavior");
  const [reportDetails, setReportDetails] = useState("");
  const [roomReports, setRoomReports] = useState<RoomReport[]>([]);
  const [reportsVisible, setReportsVisible] = useState(false);
  const [roomBans, setRoomBans] = useState<RoomBan[]>([]);
  const [bansVisible, setBansVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const sessionSync = useGameWaveSessionSync(activeSessionId || null, Boolean(activeSessionId), roomRole !== "spectator");

  const clearLocalRoomState = useCallback((reason: string) => {
    setCreatedRoomId("");
    setIsRoomHost(false);
    setRoomRole("member");
    setActiveSessionId("");
    setSessionStatusState("");
    setRoomPresence([]);
    setInviteToken("");
    setReportTargetUserId("");
    setRoomReports([]);
    setReportsVisible(false);
    setRoomBans([]);
    setBansVisible(false);
    setMessage(reason);
  }, []);

  useEffect(() => {
    onSessionChange?.(activeSessionId || null, roomRole, roomGameKey);
  }, [activeSessionId, roomRole, onSessionChange]);

  useEffect(() => {
    onBroadcastRoomChange?.(createdRoomId || null, Boolean(createdRoomId) && isRoomHost);
  }, [createdRoomId, isRoomHost, onBroadcastRoomChange]);

  const loadRooms = useCallback(async () => {
    if (!gameWaveSupabase || !session) return;
    const { data, error } = await gameWaveSupabase
      .from("gamewave_rooms")
      .select("id,name,game_key,max_players,spectator_limit,created_at")
      .eq("visibility", "public")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) setMessage(error.message);
    else setRooms((data ?? []) as PublicRoom[]);
  }, [session]);

  useEffect(() => { void loadRooms(); }, [loadRooms]);

  // Restore the user's active room and host/session controls after a reload or reconnect.
  useEffect(() => {
    const backend = gameWaveSupabase;
    if (!backend || !session) return;
    let active = true;
    void backend.rpc("gamewave_get_my_active_room").then(async ({ data, error }) => {
      if (!active) return;
      if (error) {
        setMessage(error.message);
        return;
      }
      if (!data || typeof data !== "object" || Array.isArray(data)) return;
      const restored = data as {
        room_id?: string;
        role?: "host" | "player" | "spectator";
        session_id?: string | null;
        session_status?: "created" | "running" | "paused" | "finished" | "aborted" | null;
      };
      if (!restored.room_id || !restored.role) return;
      const { data: restoredRoom } = await backend.from("gamewave_rooms").select("game_key").eq("id", restored.room_id).maybeSingle();
      setRoomGameKey(restoredRoom?.game_key === "orbit-breaker" ? "orbit-breaker" : "neon-drift");
      setCreatedRoomId(restored.room_id);
      setRoomRole(restored.role);
      setIsRoomHost(restored.role === "host");
      if (restored.session_id && restored.session_status && ["created", "running", "paused"].includes(restored.session_status)) {
        setActiveSessionId(restored.session_id);
        setSessionStatusState(restored.session_status === "created" ? "" : restored.session_status);
      }
    }, (error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : "Could not restore the active room.");
    });
    return () => { active = false; };
  }, [session]);
  useEffect(() => {
    const invite = new URLSearchParams(window.location.search).get("invite");
    if (invite) setInviteToken(window.location.href);
  }, []);

  useEffect(() => {
    if (!gameWaveSupabase || !session || !createdRoomId) {
      setRoomPresence([]);
      return;
    }
    const channel = gameWaveSupabase.channel(`gamewave-room:${createdRoomId}`, {
      config: { presence: { key: session.user.id } }
    });
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let disposed = false;
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<{ user_id: string; label: string; role: string }>();
      setRoomPresence(Object.values(state).flat());
    });
    channel.subscribe(async status => {
      if (disposed) return;
      if (status === "SUBSCRIBED") {
        await channel.track({
          user_id: session.user.id,
          label: `Player ${session.user.id.slice(0, 6)}`,
          role: roomRole
        });
        if (disposed) return;
        void updateRoomPresence(rpcClient(), createdRoomId, "connected").catch(error => {
          if (isRoomMembershipRevoked(error)) {
            clearLocalRoomState("You were removed from this room. Room access has been revoked.");
            void channel.untrack();
            void gameWaveSupabase?.removeChannel(channel);
            return;
          }
          setMessage(error instanceof Error ? error.message : "Could not update room presence.");
        });
        if (!heartbeat) {
          heartbeat = setInterval(() => {
            void updateRoomPresence(rpcClient(), createdRoomId, "connected").catch(error => {
              if (isRoomMembershipRevoked(error)) {
                clearLocalRoomState("You were removed from this room. Room access has been revoked.");
                void channel.untrack();
                void gameWaveSupabase?.removeChannel(channel);
                return;
              }
              // Transient failures retry on the next presence heartbeat.
            });
          }, 30_000);
        }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = undefined;
        void updateRoomPresence(rpcClient(), createdRoomId, "reconnecting").catch(() => undefined);
      }
    });
    return () => {
      disposed = true;
      if (heartbeat) clearInterval(heartbeat);
      void updateRoomPresence(rpcClient(), createdRoomId, "disconnected").catch(() => undefined);
      void gameWaveSupabase?.removeChannel(channel);
    };
  }, [createdRoomId, roomRole, session, clearLocalRoomState]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!gameWaveSupabase) return;
    setBusy(true);
    setMessage("");
    const { error } = await gameWaveSupabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin }
    });
    setMessage(error ? error.message : "Check your email for the secure GameWave sign-in link.");
    setBusy(false);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!gameWaveSupabase) return;
    setBusy(true);
    setMessage("");
    try {
      const roomId = await createRoom(rpcClient(), {
        name: roomName,
        gameKey: roomGameKey,
        visibility,
        maxPlayers: 4,
        spectatorLimit: 20
      });
      setCreatedRoomId(roomId);
      setRoomGameKey(roomGameKey);
      setIsRoomHost(true);
      setRoomRole("host");
      setActiveSessionId("");
      setSessionStatusState("");
      setMessage("Room created. Generate a one-time invite or share the public room listing.");
      await loadRooms();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create room.");
    } finally {
      setBusy(false);
    }
  }

  async function makeInvite(role: "player" | "spectator") {
    if (!gameWaveSupabase || !createdRoomId) return;
    setBusy(true);
    try {
      const token = await createRoomInvite(rpcClient(), createdRoomId, role, 3600, 1);
      const inviteUrl = new URL(window.location.href);
      inviteUrl.searchParams.set("invite", token);
      setInviteToken(inviteUrl.toString());
      setMessage("Invite generated. It expires in one hour and can be used once.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create invite.");
    } finally {
      setBusy(false);
    }
  }

  async function redeem(event: FormEvent) {
    event.preventDefault();
    if (!gameWaveSupabase || !session || !inviteToken.trim()) return;
    setBusy(true);
    try {
      let token = inviteToken.trim();
      if (inviteToken.includes("invite=")) {
        try { token = new URL(inviteToken, window.location.origin).searchParams.get("invite") ?? token; } catch { /* treat input as a raw token */ }
      }
      const roomId = await redeemRoomInvite(rpcClient(), token);
      const { data: membership, error: membershipError } = await gameWaveSupabase
        .from("gamewave_room_members")
        .select("role")
        .eq("room_id", roomId)
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (membershipError || !membership) {
        throw new Error(membershipError?.message ?? "Invite was accepted, but room membership could not be confirmed.");
      }
      const role = membership.role as "host" | "player" | "spectator";
      const { data: room } = await gameWaveSupabase.from("gamewave_rooms").select("game_key").eq("id", roomId).maybeSingle();
      setRoomGameKey(room?.game_key === "orbit-breaker" ? "orbit-breaker" : "neon-drift");
      setCreatedRoomId(roomId);
      setIsRoomHost(role === "host");
      setRoomRole(role);
      setMessage(`Invite accepted. You joined as ${role}.`);
      await loadRooms();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Invite could not be redeemed.");
    } finally {
      setBusy(false);
    }
  }

  async function join(roomId: string, role: "player" | "spectator", gameKey: string) {
    if (!gameWaveSupabase) return;
    setBusy(true);
    try {
      await joinPublicRoom(rpcClient(), roomId, role);
      setCreatedRoomId(roomId);
      setRoomGameKey(gameKey);
      setIsRoomHost(false);
      setRoomRole(role);
      setMessage(`Joined public room as ${role}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not join room.");
    } finally {
      setBusy(false);
    }
  }

  async function beginSession() {
    if (!gameWaveSupabase || !createdRoomId || !isRoomHost) return;
    setBusy(true);
    try {
      const id = await startRoomSession(rpcClient(), createdRoomId);
      setActiveSessionId(id);
      setSessionStatusState("running");
      setMessage("Game session started. Room membership remains controlled by the host.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start session."); }
    finally { setBusy(false); }
  }

  async function changeSessionStatus(next: "paused" | "running" | "finished" | "aborted") {
    if (!gameWaveSupabase || !activeSessionId) return;
    setBusy(true);
    try {
      await setSessionStatus(rpcClient(), activeSessionId, next);
      setSessionStatusState(next);
      if (next === "finished" || next === "aborted") setActiveSessionId("");
      setMessage(`Session ${next}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update session."); }
    finally { setBusy(false); }
  }

  async function sendSessionInput(direction: -1 | 0 | 1) {
    if (!activeSessionId) return;
    try {
      const result = await sessionSync.submitInput(direction);
      setMessage(`Server accepted input. Authoritative update #${result.sequence}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Game input was rejected.");
    }
  }

  async function moderateRoomMember(targetUserId: string, action: "kick" | "ban") {
    if (!gameWaveSupabase || !createdRoomId || !isRoomHost || !targetUserId || targetUserId === session?.user.id) return;
    setBusy(true);
    try {
      const reason = action === "ban" ? "Banned by the GameWave room host." : "Removed by the GameWave room host.";
      const { error } = await gameWaveSupabase.rpc("gamewave_moderate_room_member", {
        p_room_id: createdRoomId,
        p_target_user_id: targetUserId,
        p_action: action,
        p_reason: reason,
        p_duration_seconds: action === "ban" ? 3600 : null
      });
      if (error) throw error;

      setRoomPresence(current => current.filter(member => member.user_id !== targetUserId));
      let liveDisconnectNote = "";
      const { data: removal, error: removalError } = await gameWaveSupabase.functions.invoke("gamewave-broadcast", {
        body: { action: "remove_participant", roomId: createdRoomId, targetUserId }
      });
      if (removalError) {
        liveDisconnectNote = " Live broadcast disconnection could not be confirmed: " + removalError.message;
      } else if (removal?.providerConfigured === false) {
        liveDisconnectNote = " Live broadcast disconnect is unavailable until the shared TIKORA LiveKit server secrets are configured.";
      } else if (removal?.removed !== true) {
        liveDisconnectNote = " Live broadcast disconnection was not confirmed.";
      }
      setMessage(action === "ban"
        ? "Member banned for one hour and removed from the room." + liveDisconnectNote
        : "Member removed from the room." + liveDisconnectNote);
      await loadRooms();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Room moderation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitRoomReport(event: FormEvent) {
    event.preventDefault();
    if (!gameWaveSupabase || !createdRoomId || !reportTargetUserId) return;
    setBusy(true);
    try {
      const { error } = await gameWaveSupabase.rpc("gamewave_report_room_member", {
        p_room_id: createdRoomId,
        p_reported_user_id: reportTargetUserId,
        p_category: reportCategory,
        p_details: reportDetails.trim()
      });
      if (error) throw error;
      setReportTargetUserId("");
      setReportDetails("");
      setMessage("Your report was submitted to the room host for review.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not submit your report.");
    } finally {
      setBusy(false);
    }
  }

  async function loadRoomReports() {
    if (!gameWaveSupabase || !createdRoomId || !isRoomHost) return;
    setBusy(true);
    try {
      const { data, error } = await gameWaveSupabase.rpc("gamewave_list_room_reports", { p_room_id: createdRoomId });
      if (error) throw error;
      setRoomReports(Array.isArray(data) ? data as RoomReport[] : []);
      setReportsVisible(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load room reports.");
    } finally {
      setBusy(false);
    }
  }

  async function loadRoomBans() {
    if (!gameWaveSupabase || !createdRoomId || !isRoomHost) return;
    setBusy(true);
    try {
      const { data, error } = await gameWaveSupabase.rpc("gamewave_list_room_bans", { p_room_id: createdRoomId });
      if (error) throw error;
      setRoomBans(Array.isArray(data) ? data as RoomBan[] : []);
      setBansVisible(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load active room bans.");
    } finally {
      setBusy(false);
    }
  }

  async function unbanRoomMember(targetUserId: string) {
    if (!gameWaveSupabase || !createdRoomId || !isRoomHost || !targetUserId) return;
    setBusy(true);
    try {
      const { error } = await gameWaveSupabase.rpc("gamewave_moderate_room_member", {
        p_room_id: createdRoomId,
        p_target_user_id: targetUserId,
        p_action: "unban",
        p_reason: "Unbanned by the GameWave room host.",
        p_duration_seconds: null
      });
      if (error) throw error;
      setRoomBans(current => current.filter(ban => ban.user_id !== targetUserId));
      setMessage("Member ban revoked. The user may join again if room access permits.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not unban this room member.");
    } finally {
      setBusy(false);
    }
  }

  async function reviewRoomReport(reportId: string, status: "reviewing" | "resolved" | "dismissed") {
    if (!gameWaveSupabase || !createdRoomId || !isRoomHost) return;
    setBusy(true);
    try {
      const { error } = await gameWaveSupabase.rpc("gamewave_review_room_report", {
        p_report_id: reportId,
        p_status: status
      });
      if (error) throw error;
      setRoomReports(current => current.map(report => report.id === reportId ? {
        ...report,
        status
      } : report));
      setMessage("Report marked " + status + ".");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the report.");
    } finally {
      setBusy(false);
    }
  }

  async function leaveCurrentRoom() {
    if (!gameWaveSupabase || !createdRoomId) return;
    setBusy(true);
    try {
      await leaveRoom(rpcClient(), createdRoomId);
      setCreatedRoomId("");
      setIsRoomHost(false);
      setRoomRole("member");
      setActiveSessionId("");
      setSessionStatusState("");
      setRoomPresence([]);
      setInviteToken("");
      setMessage("You left the GameWave room.");
      await loadRooms();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not leave the room.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!gameWaveSupabase) return;
    await gameWaveSupabase.auth.signOut();
    setCreatedRoomId("");
    setIsRoomHost(false);
    setRoomRole("member");
    setActiveSessionId("");
    setSessionStatusState("");
    setInviteToken("");
    setMessage("Signed out of GameWave.");
  }

  async function copyInvite() {
    if (!inviteToken) return;
    try {
      await navigator.clipboard.writeText(inviteToken);
      setMessage("Invite link copied.");
    } catch {
      setMessage("Copy is unavailable here. Select and copy the invite link manually.");
    }
  }

  if (!configured) return <section className="page">
    <div className="section-heading"><div><span className="eyebrow">PLAY TOGETHER</span><h3>Multiplayer hub</h3></div></div>
    <div className="backend-setup"><ShieldCheck size={30}/><h3>Connect the standalone GameWave backend</h3><p>Multiplayer is ready to connect, but this deployment has no GameWave Supabase URL or public anon key. Configure the dedicated GameWave project using the variables in .env.example, apply the migrations, then rebuild the app. Do not use TIKORA's service-role key or share private credentials in the browser.</p><code>VITE_GAMEWAVE_SUPABASE_URL</code><code>VITE_GAMEWAVE_SUPABASE_ANON_KEY</code></div>
  </section>;

  if (loading) return <div className="multiplayer-panel">Checking GameWave sign-in…</div>;

  if (!session) return <section className="page">
    <div className="section-heading"><div><span className="eyebrow">PLAY TOGETHER</span><h3>Multiplayer hub</h3><p className="muted">Sign in to create rooms, invite players, and join public sessions.</p></div></div>
    <form className="auth-panel" onSubmit={signIn}><div className="panel-icon"><Mail size={28}/></div><h3>Sign in to GameWave</h3><p>A secure one-time sign-in link will be sent to your email.</p><input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/><button className="primary-button" disabled={busy}><Mail size={15}/> Send sign-in link</button></form>
    {message && <div className="notice" role="status">{message}</div>}
  </section>;

  return <section className="page">
    <div className="section-heading"><div><span className="eyebrow">PLAY TOGETHER</span><h3>Multiplayer hub</h3><p className="muted">Signed in as {session.user.email ?? "GameWave player"}</p></div><button className="secondary-button" onClick={signOut}><LogOut size={14}/> Sign out</button></div>
    {message && <div className="notice" role="status">{message}<button onClick={() => setMessage("")}>Dismiss</button></div>}
    <div className="multiplayer-workspace">
      <form className="room-create-panel" onSubmit={create}>
        <div className="panel-icon"><Users size={27}/></div><h3>Create a room</h3><p>Start an independent GameWave room. The backend enforces host and participant permissions.</p>
        <label>Room name<input value={roomName} onChange={event => setRoomName(event.target.value)} maxLength={80} required/></label>
        <label>Game<select value={roomGameKey} onChange={event => setRoomGameKey(event.target.value)}><option value="neon-drift">Neon Drift</option><option value="orbit-breaker">Orbit Breaker</option></select></label>
        <label>Visibility<select value={visibility} onChange={event => setVisibility(event.target.value as GameWaveRoomVisibility)}><option value="private">Private — invite only</option><option value="unlisted">Unlisted — invite link</option><option value="public">Public — discoverable</option></select></label>
        <button className="primary-button" disabled={busy}><Users size={15}/> Create Neon Drift room</button>
        {createdRoomId && <div className="created-room"><small>ACTIVE ROOM ID</small><code>{createdRoomId}</code><button type="button" className="small-button" onClick={leaveCurrentRoom} disabled={busy}>Leave room</button>{isRoomHost && <div className="invite-actions"><button type="button" className="small-button" onClick={() => makeInvite("player")} disabled={busy}>Invite player</button><button type="button" className="small-button" onClick={() => makeInvite("spectator")} disabled={busy}>Invite spectator</button></div>}<div className="room-presence"><Users size={13}/><span>{roomPresence.length} online in this room</span>
          {roomPresence.map(member => <div className="room-presence-member" key={member.user_id}>
            <small>{member.label} · {member.role}</small>
            {member.user_id !== session?.user.id && isRoomHost && member.role !== "host" && <>
              <button type="button" className="small-button moderation-kick" onClick={() => void moderateRoomMember(member.user_id,"kick")} disabled={busy} title="Remove this member"><UserX size={12}/> Remove</button>
              <button type="button" className="small-button moderation-ban" onClick={() => void moderateRoomMember(member.user_id,"ban")} disabled={busy} title="Ban this member for one hour"><Ban size={12}/> Ban 1h</button>
            </>}
            {member.user_id !== session?.user.id && !isRoomHost && <button type="button" className="small-button" onClick={() => setReportTargetUserId(member.user_id)} disabled={busy}><Flag size={12}/> Report</button>}
          </div>)}
        </div>
        {reportTargetUserId && <form className="room-report-form" onSubmit={submitRoomReport}>
          <div><b>Report room member</b><small>Reports are visible to the room host.</small></div>
          <select value={reportCategory} onChange={event => setReportCategory(event.target.value)}>
            <option value="disruptive_behavior">Disruptive behavior</option><option value="harassment">Harassment</option><option value="cheating">Cheating</option><option value="spam">Spam</option><option value="safety_concern">Safety concern</option><option value="other">Other</option>
          </select>
          <textarea value={reportDetails} onChange={event => setReportDetails(event.target.value)} maxLength={1000} rows={2} placeholder="Optional details (up to 1,000 characters)"/>
          <div className="room-report-actions"><button type="submit" className="small-button" disabled={busy}>Submit report</button><button type="button" className="small-button" onClick={() => setReportTargetUserId("")}>Cancel</button></div>
        </form>}
        {isRoomHost && <div className="room-moderation-panel">
          <button type="button" className="secondary-button" onClick={() => reportsVisible ? setReportsVisible(false) : void loadRoomReports()} disabled={busy}><ShieldCheck size={14}/>{reportsVisible ? "Hide reports" : "Review room reports"}</button>
          <button type="button" className="secondary-button" onClick={() => bansVisible ? setBansVisible(false) : void loadRoomBans()} disabled={busy}><Ban size={14}/>{bansVisible ? "Hide active bans" : "Manage active bans"}</button>
          {bansVisible && (roomBans.length ? roomBans.map(ban => <article className="room-report-card room-ban-card" key={ban.id}>
            <div className="room-report-card-head"><b>Banned user {ban.user_id.slice(0,8)}</b><span>ACTIVE</span></div>
            <p>{ban.reason}</p>
            <small>{ban.expires_at ? "Expires " + new Date(ban.expires_at).toLocaleString() : "No expiry set"}</small>
            <div className="room-report-actions"><button type="button" className="small-button" onClick={() => void unbanRoomMember(ban.user_id)} disabled={busy}>Unban member</button></div>
          </article>) : <p className="muted">No active bans in this room.</p>)}
          {reportsVisible && (roomReports.length ? roomReports.map(report => <article className="room-report-card" key={report.id}>
            <div className="room-report-card-head"><b>{report.category.replaceAll("_"," ")}</b><span>{report.status}</span></div>
            <p>{report.details || "No additional details supplied."}</p>
            <small>Reporter {report.reporter_user_id.slice(0,8)} · Reported {report.reported_user_id?.slice(0,8) ?? "room"}</small>
            {report.status !== "resolved" && report.status !== "dismissed" && <div className="room-report-actions">
              {report.status === "open" && <button type="button" className="small-button" onClick={() => void reviewRoomReport(report.id,"reviewing")} disabled={busy}>Mark reviewing</button>}
              <button type="button" className="small-button" onClick={() => void reviewRoomReport(report.id,"resolved")} disabled={busy}>Resolve</button>
              <button type="button" className="small-button" onClick={() => void reviewRoomReport(report.id,"dismissed")} disabled={busy}>Dismiss</button>
            </div>}
          </article>) : <p className="muted">No room reports have been submitted.</p>)}
        </div>}{isRoomHost && !activeSessionId && <button type="button" className="secondary-button full-width" onClick={beginSession} disabled={busy}>Start game session</button>}{isRoomHost && activeSessionId && <div className="session-actions"><span>SESSION · {sessionStatus.toUpperCase()}</span>{sessionStatus === "running" ? <button type="button" className="small-button" onClick={() => changeSessionStatus("paused")} disabled={busy}>Pause</button> : sessionStatus === "paused" ? <button type="button" className="small-button" onClick={() => changeSessionStatus("running")} disabled={busy}>Resume</button> : null}{(sessionStatus === "running" || sessionStatus === "paused") && <button type="button" className="small-button" onClick={() => changeSessionStatus("finished")} disabled={busy}>Finish</button>}</div>}{activeSessionId && <div className="session-sync-status" role="status"><span>Game state sync · {sessionSync.connectionState}</span>{sessionSync.snapshot && <small>Latest update #{sessionSync.snapshot.sequence}</small>}{sessionSync.error && <small>{sessionSync.error}</small>}{sessionSync.snapshot && <small>Authoritative tick {String(sessionSync.snapshot.state.tick ?? 0)}</small>}{roomRole !== "spectator" && <div className="session-input-controls"><button type="button" className="small-button" onClick={() => void sendSessionInput(-1)} disabled={!sessionSync.ready || busy}>◀ Move left</button><button type="button" className="small-button" onClick={() => void sendSessionInput(0)} disabled={!sessionSync.ready || busy}>Hold</button><button type="button" className="small-button" onClick={() => void sendSessionInput(1)} disabled={!sessionSync.ready || busy}>Move right ▶</button></div>}{roomRole === "spectator" && <small>Watch-only role · gameplay input disabled</small>}</div>}</div>}
        {inviteToken && <div className="invite-copy"><code>{inviteToken}</code><button type="button" className="small-button" onClick={copyInvite}><Copy size={13}/> Copy</button></div>}
      </form>
      <div className="room-discovery-panel">
        <div className="room-panel-heading"><div><h3>Public rooms</h3><p>Open rooms you can join now.</p></div><button className="icon-button" onClick={() => void loadRooms()} aria-label="Refresh rooms"><RefreshCw size={16}/></button></div>
        {rooms.length ? rooms.map(room => <div className="public-room" key={room.id}><div><b>{room.name}</b><small>{room.game_key} · up to {room.max_players} players · {room.spectator_limit} spectators</small></div><div className="room-actions"><button className="small-button" onClick={() => join(room.id,"player",room.game_key)} disabled={busy}>Play</button><button className="small-button" onClick={() => join(room.id,"spectator",room.game_key)} disabled={busy}>Watch</button></div></div>) : <div className="empty-rooms"><Users size={24}/><span>No public rooms are open right now.</span></div>}
        <form className="redeem-invite" onSubmit={redeem}><label>Have an invite link?<input value={inviteToken} onChange={event => setInviteToken(event.target.value)} placeholder="Paste invite link or token" required/></label><button className="secondary-button" disabled={busy}><DoorOpen size={14}/> Redeem invite</button></form>
      </div>
    </div>
    <p className="multiplayer-footnote"><ShieldCheck size={14}/> Room membership, invites and session permissions are enforced by the GameWave database functions. Game state snapshots remain server-write-only.</p>
  </section>;
}
