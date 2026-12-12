import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LiveRoom } from "../live/LiveRoom";

type LiveSession = {
  id: string;
  host_user_id: string;
  title: string;
  room_name: string;
  cohost_layout: string;
  max_cohosts: number;
  status: string;
  visibility: string;
};
type Invitation = {
  id: string;
  session_id: string;
  inviter_user_id: string;
  invitee_user_id: string;
  status: string;
  expires_at: string;
  session?: Pick<LiveSession, "title"> | null;
};
type Participant = { user_id: string; role: string; status: string; team_side: "team_a" | "team_b" | null };
type Person = { id: string; username: string; display_name: string };

const layouts = [
  { value: "grid_2", label: "Two hosts · split screen", count: 2 },
  { value: "grid_3", label: "Three hosts · grid", count: 3 },
  { value: "grid_4", label: "Four hosts · grid", count: 4 },
  { value: "versus_1v1", label: "Host A vs Host B", count: 2 },
  { value: "versus_2v2", label: "Host A & B vs Host C & D", count: 4 }
] as const;

export function LiveHub({ client, userId }: { client: SupabaseClient; userId: string }) {
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [inRoom, setInRoom] = useState(false);
  const [showStartForm, setShowStartForm] = useState(false);
  const [startTitle, setStartTitle] = useState("");
  const [startMode, setStartMode] = useState<"video_audio" | "audio_only" | "gaming">("video_audio");
  const [startVisibility, setStartVisibility] = useState<"public" | "followers" | "private">("public");
  const [gameTitle, setGameTitle] = useState("");

  const selected = useMemo(() => sessions.find(item => item.id === selectedId) ?? null, [sessions, selectedId]);
  const isHost = selected?.host_user_id === userId;
  const activeHostCount = 1 + participants.filter(item => item.role === "cohost" && item.status === "active").length;

  const loadHub = useCallback(async () => {
    setLoading(true);
    const [sessionResult, membershipResult, inviteResult] = await Promise.all([
      client.from("live_sessions")
        .select("id,host_user_id,title,room_name,cohost_layout,max_cohosts,status,visibility")
        .eq("status", "live")
        .or(`host_user_id.eq.${userId},visibility.eq.public,visibility.eq.followers`)
        .order("started_at", { ascending: false })
        .limit(30),
      client.from("live_participants").select("session_id")
        .eq("user_id", userId).eq("status", "active"),
      client.from("live_cohost_invitations")
        .select("id,session_id,inviter_user_id,invitee_user_id,status,expires_at")
        .eq("invitee_user_id", userId)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
    ]);
    if (sessionResult.error) setNotice(sessionResult.error.message);
    if (membershipResult.error) setNotice(membershipResult.error.message);
    else {
      const memberSessionIds = [...new Set((membershipResult.data ?? []).map(item => item.session_id))];
      const memberSessions = memberSessionIds.length
        ? await client.from("live_sessions")
            .select("id,host_user_id,title,room_name,cohost_layout,max_cohosts,status,visibility")
            .in("id", memberSessionIds).eq("status", "live")
        : { data: [], error: null };
      if (memberSessions.error) setNotice(memberSessions.error.message);
      const rows = [...new Map([
        ...((sessionResult.data ?? []) as LiveSession[]),
        ...((memberSessions.data ?? []) as LiveSession[])
      ].map(item => [item.id, item])).values()]
        .sort((a, b) => a.title.localeCompare(b.title));
      setSessions(rows);
      if (!selectedId && rows.length) setSelectedId(rows[0].id);
      if (selectedId && !rows.some(row => row.id === selectedId)) setSelectedId(rows[0]?.id ?? "");
    }
    if (inviteResult.error) setNotice(inviteResult.error.message);
    else {
      const invites = (inviteResult.data ?? []) as Invitation[];
      const sessionIds = [...new Set(invites.map(item => item.session_id))];
      const titleResult = sessionIds.length
        ? await client.from("live_sessions").select("id,title").in("id", sessionIds)
        : { data: [], error: null };
      if (titleResult.error) setNotice(titleResult.error.message);
      const titles = new Map((titleResult.data ?? []).map(item => [item.id, item.title]));
      setInvitations(invites.map(item => ({ ...item, session: { title: titles.get(item.session_id) ?? "LIVE session" } })));
    }
    setLoading(false);
  }, [client, userId, selectedId]);

  const loadParticipants = useCallback(async () => {
    if (!selected || !isHost) { setParticipants([]); return; }
    const { data, error } = await client.from("live_participants")
      .select("user_id,role,status,team_side")
      .eq("session_id", selected.id)
      .eq("role", "cohost")
      .eq("status", "active");
    if (error) setNotice(error.message);
    else setParticipants((data ?? []) as Participant[]);
  }, [client, selected, isHost]);

  useEffect(() => { void loadHub(); }, [loadHub]);
  useEffect(() => { void loadParticipants(); }, [loadParticipants]);
  useEffect(() => {
    const incoming = client.channel(`tikora-cohost-incoming-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "live_cohost_invitations",
        filter: `invitee_user_id=eq.${userId}`
      }, () => { void loadHub(); })
      .subscribe();
    const outgoing = client.channel(`tikora-cohost-outgoing-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "live_cohost_invitations",
        filter: `inviter_user_id=eq.${userId}`
      }, () => { void loadHub(); })
      .subscribe();
    const participantsChannel = selectedId
      ? client.channel(`tikora-live-members-${selectedId}`)
          .on("postgres_changes", {
            event: "*", schema: "public", table: "live_participants",
            filter: `session_id=eq.${selectedId}`
          }, () => { void loadParticipants(); })
          .subscribe()
      : null;
    return () => {
      void client.removeChannel(incoming);
      void client.removeChannel(outgoing);
      if (participantsChannel) void client.removeChannel(participantsChannel);
    };
  }, [client, userId, selectedId, loadHub, loadParticipants]);

  async function startLive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startTitle.trim()) return;
    setBusy(true);
    const { data, error } = await client.functions.invoke("live-session-start", {
      body: {
        title: startTitle.trim(),
        broadcast_mode: startMode,
        visibility: startVisibility,
        game_title: startMode === "gaming" ? gameTitle.trim() : undefined,
        allow_cohost: true,
        allow_multi_guest: true,
        max_cohosts: 3
      }
    });
    if (error || !data?.session?.id) {
      setNotice(error?.message ?? data?.error ?? "Unable to start LIVE.");
    } else {
      setNotice("Your LIVE room is ready. Join to start broadcasting.");
      setStartTitle("");
      setGameTitle("");
      setShowStartForm(false);
      await loadHub();
      setSelectedId(data.session.id);
    }
    setBusy(false);
  }

  async function endLive() {
    if (!selected) return;
    setBusy(true);
    const { error } = await client.functions.invoke("live-session-end", {
      body: { session_id: selected.id }
    });
    if (error) setNotice(error.message);
    else {
      setNotice("Your LIVE session has ended.");
      setInRoom(false);
      setSelectedId("");
      await loadHub();
    }
    setBusy(false);
  }

  async function searchCreators(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = search.trim().replace(/[,%_\\]/g, "");
    if (!term) return;
    const [byUsername, byName] = await Promise.all([
      client.from("profiles").select("id,username,display_name").ilike("username", `%${term}%`).eq("account_status", "active").neq("id", userId).limit(8),
      client.from("profiles").select("id,username,display_name").ilike("display_name", `%${term}%`).eq("account_status", "active").neq("id", userId).limit(8)
    ]);
    if (byUsername.error) setNotice(byUsername.error.message);
    else if (byName.error) setNotice(byName.error.message);
    else setPeople([...new Map([...((byUsername.data ?? []) as Person[]), ...((byName.data ?? []) as Person[])].map(person => [person.id, person])).values()]);
  }

  async function invite(personId: string) {
    if (!selected) return;
    setBusy(true);
    const { error } = await client.rpc("tikora_invite_live_cohost", {
      p_session_id: selected.id,
      p_invitee_user_id: personId
    });
    setNotice(error ? error.message : "Co-host invitation sent. It expires in two minutes.");
    if (!error) setPeople(current => current.filter(person => person.id !== personId));
    setBusy(false);
  }

  async function respond(invitationId: string, accept: boolean) {
    setBusy(true);
    const { error } = await client.rpc("tikora_respond_live_cohost_invitation", {
      p_invitation_id: invitationId,
      p_accept: accept
    });
    setNotice(error ? error.message : accept ? "You are now a co-host. Join the LIVE room to publish your camera and microphone." : "Invitation declined.");
    await loadHub();
    setBusy(false);
  }

  async function remove(personId: string) {
    if (!selected) return;
    setBusy(true);
    const { error } = await client.rpc("tikora_remove_live_cohost", {
      p_session_id: selected.id,
      p_cohost_user_id: personId
    });
    setNotice(error ? error.message : "Co-host removed from this LIVE.");
    await loadParticipants();
    setBusy(false);
  }

  async function assignTeam(personId: string, teamSide: "team_a" | "team_b") {
    if (!selected) return;
    setBusy(true);
    const { error } = await client.rpc("tikora_assign_live_cohost_team", {
      p_session_id: selected.id,
      p_cohost_user_id: personId,
      p_team_side: teamSide
    });
    setNotice(error ? error.message : "Co-host team assignment updated.");
    await loadParticipants();
    setBusy(false);
  }

  async function changeLayout(layout: string) {
    if (!selected) return;
    setBusy(true);
    const { error } = await client.rpc("tikora_set_live_cohost_layout", {
      p_session_id: selected.id,
      p_layout: layout
    });
    setNotice(error ? error.message : "LIVE layout updated.");
    await loadHub();
    setBusy(false);
  }

  const participantIds = participants.map(item => item.user_id);
  const [participantProfiles, setParticipantProfiles] = useState<Person[]>([]);
  useEffect(() => {
    let cancelled = false;
    if (!participantIds.length) { setParticipantProfiles([]); return; }
    void client.from("profiles").select("id,username,display_name").in("id", participantIds)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setNotice(error.message);
        else setParticipantProfiles((data ?? []) as Person[]);
      });
    return () => { cancelled = true; };
  }, [client, participantIds.join("|")]);

  if (inRoom && selected) return <LiveRoom client={client} sessionId={selected.id} onLeave={() => setInRoom(false)} />;
  if (loading) return <section className="social-main"><p className="muted">Loading LIVE sessions…</p></section>;

  return <section className="social-main live-hub">
    <div className="feed-heading"><div><p className="eyebrow">REAL-TIME BROADCASTS</p><h1>LIVE</h1><p className="muted">Start a broadcast, watch creators and manage independent co-hosts on one screen.</p></div><div className="live-room-actions"><button type="button" onClick={() => setShowStartForm(value => !value)}>Start LIVE</button><button type="button" onClick={() => void loadHub()}>Refresh</button></div></div>
    {showStartForm && <form className="live-start-form" onSubmit={startLive}><h2>Start a LIVE broadcast</h2><label htmlFor="live-title">LIVE title</label><input id="live-title" value={startTitle} onChange={event => setStartTitle(event.target.value)} maxLength={120} required placeholder="What are you going live about?" /><label htmlFor="live-mode">Broadcast mode</label><select id="live-mode" value={startMode} onChange={event => setStartMode(event.target.value as typeof startMode)}><option value="video_audio">Video + audio</option><option value="audio_only">Audio-only</option><option value="gaming">Gaming / screen share</option></select>{startMode === "gaming" && <><label htmlFor="live-game-title">Game title</label><input id="live-game-title" value={gameTitle} onChange={event => setGameTitle(event.target.value)} maxLength={100} required /></>}<label htmlFor="live-visibility">Who can watch?</label><select id="live-visibility" value={startVisibility} onChange={event => setStartVisibility(event.target.value as typeof startVisibility)}><option value="public">Public</option><option value="followers">Followers</option><option value="private">Private / invited participants</option></select><button type="submit" disabled={busy || !startTitle.trim()}> {busy ? "Starting…" : "Create LIVE room"}</button></form>}
    {notice && <p className="form-message" role="status">{notice}</p>}
    {invitations.length > 0 && <section className="live-invitations"><h2>Co-host invitations</h2>{invitations.map(inviteItem => <article key={inviteItem.id} className="live-invitation"><div><strong>{inviteItem.session?.title}</strong><span>Invitation expires {new Date(inviteItem.expires_at).toLocaleTimeString()}</span></div><button type="button" disabled={busy} onClick={() => void respond(inviteItem.id, true)}>Accept</button><button type="button" className="secondary-button" disabled={busy} onClick={() => void respond(inviteItem.id, false)}>Decline</button></article>)}</section>}
    {sessions.length === 0 ? <div className="empty-feed"><h2>No LIVE broadcasts are active.</h2><p>Start a broadcast to create a room, then invite independent co-hosts to join your screen.</p></div> : <>
      <label className="live-field-label" htmlFor="live-session-select">Active LIVE session</label>
      <select id="live-session-select" value={selectedId} onChange={event => { setInRoom(false); setSelectedId(event.target.value); }}>
        {sessions.map(item => <option key={item.id} value={item.id}>{item.title}{item.host_user_id === userId ? " · Your LIVE" : ""}</option>)}
      </select>
      {selected && <div className="live-cohost-card">
        <div className="live-cohost-header"><div><p className="eyebrow">CO-HOST CONTROL ROOM</p><h2>{selected.title}</h2><p className="muted">{activeHostCount} active host{activeHostCount === 1 ? "" : "s"} · {selected.max_cohosts} co-host seats</p></div><div className="live-room-actions"><span className="live-status">LIVE</span><button type="button" onClick={() => setInRoom(true)}>Join LIVE</button>{isHost && <button type="button" className="secondary-button" disabled={busy} onClick={() => void endLive()}>End LIVE</button>}</div></div>
        <div className="live-layout-grid">{layouts.map(layout => <button key={layout.value} type="button" disabled={!isHost || busy || activeHostCount !== layout.count} className={selected.cohost_layout === layout.value ? "live-layout-option selected" : "live-layout-option"} onClick={() => void changeLayout(layout.value)}><strong>{layout.label}</strong><span>{layout.count} active hosts required</span></button>)}</div>
        {isHost ? <>
          <h3>Active co-hosts</h3><p className="muted">For 2v2, assign one co-host to Team A with you and two co-hosts to Team B before selecting the versus layout.</p>
          {participants.length === 0 ? <p className="muted">No co-hosts have joined this LIVE yet.</p> : <ul className="live-cohost-list">{participants.map(person => <li key={person.user_id}><span>{participantProfiles.find(profile => profile.id === person.user_id)?.display_name ?? person.user_id}</span><label className="live-team-label">Team <select aria-label="Assign co-host team" value={person.team_side ?? ""} disabled={busy} onChange={event => { const value = event.target.value; if (value === "team_a" || value === "team_b") void assignTeam(person.user_id, value); }}><option value="">Unassigned</option><option value="team_a">Team A</option><option value="team_b">Team B</option></select></label><button type="button" className="secondary-button" disabled={busy} onClick={() => void remove(person.user_id)}>Remove</button></li>)}</ul>}
          <form className="live-invite-search" onSubmit={searchCreators}><label htmlFor="cohost-search">Invite a creator as co-host</label><div><input id="cohost-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search username or display name" /><button type="submit">Search</button></div></form>
          {people.length > 0 && <ul className="live-cohost-list">{people.map(person => <li key={person.id}><span>{person.display_name} <small>@{person.username}</small></span><button type="button" disabled={busy || activeHostCount - 1 >= selected.max_cohosts} onClick={() => void invite(person.id)}>Invite</button></li>)}</ul>}
        </> : <p className="muted">Only the LIVE host can invite or remove co-hosts and change the screen layout.</p>}
      </div>}
    </>}
  </section>;
}
