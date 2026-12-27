import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Room, RoomEvent, Track } from 'livekit-client'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import { getNativeTikoraCallAudioRoutes, restoreNativeTikoraCallAudioRoute, setNativeTikoraCallAudioRoute, type NativeCallAudioRoute, type NativeCallAudioRouteInfo } from './lib/native-call-audio'
import './group-call-center.css'

type CallPeer = { id: string; name: string; initials?: string; color?: string }
type GroupCallRow = {
  id: string
  host_id: string
  room_name: string
  call_type: 'audio' | 'video'
  status: 'ringing' | 'active' | 'ended'
  title: string | null
  max_participants: number
  created_at: string
  started_at: string | null
}
type GroupParticipant = {
  id: string
  call_id: string
  user_id: string
  participant_role: 'host' | 'participant'
  status: 'invited' | 'accepted' | 'declined' | 'left'
}
type RemoteTrackRecord = {
  id: string
  identity: string
  kind: Track.Kind
  source: Track.Source
  track: MediaStreamTrack
}
type Props = {
  session: Session | null
  peers: CallPeer[]
  showControls: boolean
  autoDeclineCalls?: boolean
  autoDeclineMessage?: string
  onNotify: (message: string) => void
}

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value)

export default function GroupCallCenter({ session, peers, showControls, autoDeclineCalls = false, autoDeclineMessage = '', onNotify }: Props) {
  const [calls, setCalls] = useState<GroupCallRow[]>([])
  const [membersByCall, setMembersByCall] = useState<Record<string, GroupParticipant[]>>({})
  const [names, setNames] = useState<Record<string, string>>({})
  const [creatingOpen, setCreatingOpen] = useState(false)
  const [addingOpen, setAddingOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [title, setTitle] = useState('')
  const [callType, setCallType] = useState<'audio' | 'video'>('audio')
  const [currentCall, setCurrentCall] = useState<GroupCallRow | null>(null)
  const [remoteTracks, setRemoteTracks] = useState<RemoteTrackRecord[]>([])
  const [localVideoTrack, setLocalVideoTrack] = useState<MediaStreamTrack | null>(null)
  const [localScreenTrack, setLocalScreenTrack] = useState<MediaStreamTrack | null>(null)
  const [screenSharing, setScreenSharing] = useState(false)
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(true)
  const [nativeAudioRoutes, setNativeAudioRoutes] = useState<NativeCallAudioRouteInfo[]>([])
  const [nativeAudioRoute, setNativeAudioRoute] = useState<NativeCallAudioRoute>('auto')
  const [minimized, setMinimized] = useState(false)
  const [busy, setBusy] = useState(false)
  const [, setLoading] = useState(false)
  const [error, setError] = useState('')
  const roomRef = useRef<Room | null>(null)
  const joiningRef = useRef(false)
  const joinedCallRef = useRef<string | null>(null)
  const autoDeclinedGroupCallsRef = useRef<Set<string>>(new Set())

  const pendingInvitations = useMemo(() => {
    const userId = session?.user.id
    if (!userId) return []
    return calls.filter((call) =>
      ['ringing', 'active'].includes(call.status) &&
      membersByCall[call.id]?.some((member) => member.user_id === userId && member.status === 'invited'),
    )
  }, [calls, membersByCall, session?.user.id])

  const resumableCalls = useMemo(() => {
    const userId = session?.user.id
    if (!userId || currentCall) return []
    return calls.filter((call) =>
      ((call.status === 'active') || (call.status === 'ringing' && membersByCall[call.id]?.some((member) => member.user_id === userId && member.participant_role === 'host' && member.status === 'accepted'))) &&
      membersByCall[call.id]?.some((member) => member.user_id === userId && member.status === 'accepted'),
    )
  }, [calls, currentCall, membersByCall, session?.user.id])

  const refresh = useCallback(async () => {
    if (!supabase || !session?.user.id) {
      setCalls([])
      setMembersByCall({})
      return
    }
    const userId = session.user.id
    setLoading(true)
    try {
      const { data: myMemberships, error: membershipError } = await supabase
        .from('tikora_group_call_participants')
        .select('call_id, user_id, participant_role, status')
        .eq('user_id', userId)
        .in('status', ['invited', 'accepted'])
        .order('created_at', { ascending: false })
        .limit(20)
      if (membershipError) throw membershipError
      const callIds = [...new Set((myMemberships ?? []).map((membership) => membership.call_id))]
      if (!callIds.length) {
        setCalls([])
        setMembersByCall({})
        return
      }
      const [callResult, participantResult] = await Promise.all([
        supabase.from('tikora_group_calls')
          .select('id, host_id, room_name, call_type, status, title, max_participants, created_at, started_at')
          .in('id', callIds)
          .in('status', ['ringing', 'active'])
          .order('created_at', { ascending: false }),
        supabase.from('tikora_group_call_participants')
          .select('id, call_id, user_id, participant_role, status')
          .in('call_id', callIds),
      ])
      if (callResult.error) throw callResult.error
      if (participantResult.error) throw participantResult.error
      const nextCalls = (callResult.data ?? []) as GroupCallRow[]
      setCalls(nextCalls)
      const members: Record<string, GroupParticipant[]> = {}
      for (const member of (participantResult.data ?? []) as GroupParticipant[]) {
        ;(members[member.call_id] ??= []).push(member)
      }
      setMembersByCall(members)

      const peerIds = [...new Set(nextCalls.flatMap((call) => (members[call.id] ?? []).map((member) => member.user_id)))]
      if (peerIds.length) {
        const { data: profiles } = await supabase.from('profiles').select('id, display_name').in('id', peerIds)
        if (profiles) setNames((current) => ({ ...current, ...Object.fromEntries(profiles.map((profile) => [profile.id, profile.display_name])) }))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Group calls could not be refreshed.')
    } finally {
      setLoading(false)
    }
  }, [session?.user.id])

  useEffect(() => { void refresh() }, [refresh])

  const leaveRoom = useCallback(async () => {
    const room = roomRef.current
    roomRef.current = null
    joinedCallRef.current = null
    joiningRef.current = false
    setRemoteTracks([])
    setLocalVideoTrack(null)
    setLocalScreenTrack(null)
    setScreenSharing(false)
    setCurrentCall(null)
    setMuted(false)
    setCameraOff(true)
    setMinimized(false)
    setNativeAudioRoutes([])
    setNativeAudioRoute('auto')
    void restoreNativeTikoraCallAudioRoute().catch(() => undefined)
    if (room) {
      try { await room.disconnect() } catch { /* The room may already be disconnected. */ }
    }
  }, [])

  useEffect(() => {
    if (!supabase || !session?.user.id) return
    let cancelled = false
    const channel = supabase.channel('tikora-group-calls-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_group_calls' }, (payload) => {
        const updatedCall = payload.new as { id?: string; status?: string } | null
        if (updatedCall?.id && updatedCall.id === joinedCallRef.current && updatedCall.status === 'ended') {
          void leaveRoom()
        }
        if (!cancelled) void refresh()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_group_call_participants' }, (payload) => {
        const updatedMember = payload.new as { call_id?: string; user_id?: string; status?: string } | null
        if (
          updatedMember?.call_id === joinedCallRef.current &&
          updatedMember.user_id === session.user.id &&
          (updatedMember.status === 'left' || updatedMember.status === 'declined')
        ) {
          void leaveRoom()
        }
        if (!cancelled) void refresh()
      })
      .subscribe()
    return () => {
      cancelled = true
      void supabase?.removeChannel(channel)
    }
  }, [leaveRoom, refresh, session?.user.id])

  useEffect(() => {
    if (!currentCall) return
    const latest = calls.find((call) => call.id === currentCall.id)
    if (latest && latest.status !== currentCall.status) setCurrentCall(latest)
  }, [calls, currentCall])



  const joinGroupCall = useCallback(async (call: GroupCallRow, allowWhileBusy = false) => {
    if (!supabase || !session || (busy && !allowWhileBusy) || joiningRef.current || joinedCallRef.current === call.id) return
    joiningRef.current = true
    setBusy(true)
    setError('')
    try {
      const { data, error: tokenError } = await supabase.functions.invoke('livekit-token', {
        body: { groupCallId: call.id, canPublish: true },
      })
      if (tokenError) throw new Error(tokenError.message)
      if (!data?.url || !data?.token) throw new Error('Tikora did not return a secure group-call token.')

      const room = new Room({ adaptiveStream: true, dynacast: true })
      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        const trackId = track.mediaStreamTrack.id
        setRemoteTracks((current) => [
          ...current.filter((item) => item.id !== trackId),
          { id: trackId, identity: participant.identity, kind: track.kind, source: publication.source, track: track.mediaStreamTrack },
        ])
      })
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        const trackId = track.mediaStreamTrack.id
        setRemoteTracks((current) => current.filter((item) => item.id !== trackId))
      })
      room.on(RoomEvent.LocalTrackPublished, (publication) => {
        if (publication.source === Track.Source.ScreenShare && publication.track) {
          setLocalScreenTrack(publication.track.mediaStreamTrack)
          setScreenSharing(true)
        }
      })
      room.on(RoomEvent.LocalTrackUnpublished, (publication) => {
        if (publication.source === Track.Source.ScreenShare) {
          setLocalScreenTrack(null)
          setScreenSharing(false)
        }
      })
      room.on(RoomEvent.ParticipantDisconnected, () => { void refresh() })
      await room.connect(data.url, data.token)
      roomRef.current = room
      try {
        const audioRoutes = await getNativeTikoraCallAudioRoutes()
        setNativeAudioRoutes(audioRoutes.routes)
        setNativeAudioRoute(audioRoutes.activeRoute)
      } catch {
        setNativeAudioRoutes([])
        setNativeAudioRoute('auto')
      }
      await room.localParticipant.setMicrophoneEnabled(true)
      if (call.call_type === 'video') {
        await room.localParticipant.setCameraEnabled(true)
        const publication = [...room.localParticipant.videoTrackPublications.values()]
          .find((item) => item.source === Track.Source.Camera && item.track)
        setLocalVideoTrack(publication?.track?.mediaStreamTrack ?? null)
        setCameraOff(false)
      } else {
        setCameraOff(true)
      }
      joinedCallRef.current = call.id
      setMinimized(false)
      await refresh()
      setCurrentCall(call)
    } catch (cause) {
      await leaveRoom()
      setError(cause instanceof Error ? cause.message : 'Tikora could not join the group call.')
    } finally {
      joiningRef.current = false
      setBusy(false)
    }
  }, [busy, leaveRoom, refresh, session])

  const startGroupCall = async () => {
    if (!supabase || !session || busy || selectedIds.length < 1 || selectedIds.length > 7) return
    setBusy(true)
    setError('')
    try {
      const { data, error: createError } = await supabase.rpc('start_tikora_group_call', {
        p_invited_user_ids: selectedIds,
        p_call_type: callType,
        p_title: title.trim() || null,
      })
      if (createError) throw createError
      if (typeof data !== 'string' || !isUuid(data)) throw new Error('Tikora did not confirm the group call.')
      const { data: createdCall, error: lookupError } = await supabase.from('tikora_group_calls')
        .select('id, host_id, room_name, call_type, status, title, max_participants, created_at, started_at')
        .eq('id', data)
        .single()
      if (lookupError) throw lookupError
      setCreatingOpen(false)
      setSelectedIds([])
      setTitle('')
      await joinGroupCall(createdCall as GroupCallRow, true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The group call could not be started.')
    } finally {
      setBusy(false)
    }
  }

  const respondToInvitation = async (call: GroupCallRow, action: 'accept' | 'decline', declineMessage?: string) => {
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    try {
      const { error: respondError } = await supabase.rpc('respond_tikora_group_call', {
        p_call_id: call.id,
        p_action: action,
        ...(declineMessage?.trim() ? { p_decline_message: declineMessage.trim() } : {}),
      })
      if (respondError) throw respondError
      await refresh()
      if (action === 'accept') await joinGroupCall(call, true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The group-call invitation could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!autoDeclineCalls || busy || !pendingInvitations.length) return
    const call = pendingInvitations.find((item) => !autoDeclinedGroupCallsRef.current.has(item.id))
    if (!call) return
    autoDeclinedGroupCallsRef.current.add(call.id)
    const message = autoDeclineMessage.trim()
    void respondToInvitation(call, 'decline', message || 'I cannot take a call right now.')
  }, [autoDeclineCalls, autoDeclineMessage, busy, pendingInvitations])

  const inviteMore = async () => {
    if (!supabase || !currentCall || selectedIds.length < 1 || busy) return
    setBusy(true)
    setError('')
    try {
      const { error: inviteError } = await supabase.rpc('invite_tikora_group_call_participants', {
        p_call_id: currentCall.id,
        p_invited_user_ids: selectedIds,
      })
      if (inviteError) throw inviteError
      setAddingOpen(false)
      setSelectedIds([])
      await refresh()
      onNotify('Group-call invitations sent.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'New group-call invitations could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  const endOrLeave = async () => {
    if (!supabase || !currentCall || busy) return
    const userId = session?.user.id
    const isHost = currentCall.host_id === userId
    setBusy(true)
    setError('')
    try {
      const result = isHost
        ? await supabase.rpc('end_tikora_group_call', { p_call_id: currentCall.id })
        : await supabase.rpc('respond_tikora_group_call', { p_call_id: currentCall.id, p_action: 'leave' })
      if (result.error) throw result.error
      await leaveRoom()
      await refresh()
      onNotify(isHost ? 'Group call ended for everyone.' : 'You left the group call.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The group call could not be ended.')
    } finally {
      setBusy(false)
    }
  }

  const selectNativeAudioRoute = async (route: NativeCallAudioRoute) => {
    try {
      const result = await setNativeTikoraCallAudioRoute(route)
      setNativeAudioRoute(result.route)
      setError('')
      const refreshed = await getNativeTikoraCallAudioRoutes()
      setNativeAudioRoutes(refreshed.routes)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Android could not change the group-call audio route.')
    }
  }

  const toggleMicrophone = async () => {
    const room = roomRef.current
    if (!room) return
    try {
      await room.localParticipant.setMicrophoneEnabled(muted)
      setMuted(!muted)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Microphone control failed.')
    }
  }

  const toggleCamera = async () => {
    const room = roomRef.current
    if (!room) return
    try {
      await room.localParticipant.setCameraEnabled(cameraOff)
      setCameraOff(!cameraOff)
      const publication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track)
      setLocalVideoTrack(publication?.track?.mediaStreamTrack ?? null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Camera control failed.')
    }
  }

  const switchCamera = async () => {
    const room = roomRef.current
    if (!room || !navigator.mediaDevices?.enumerateDevices) return
    try {
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput')
      const publication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track)
      const track = publication?.track
      if (!track) throw new Error('The current camera is unavailable.')
      if (inputs.length >= 2) {
        const activeId = track.mediaStreamTrack.getSettings().deviceId
        const activeIndex = inputs.findIndex((device) => device.deviceId === activeId)
        const next = inputs[(activeIndex + 1 + inputs.length) % inputs.length]
        await room.switchActiveDevice('videoinput', next.deviceId)
      } else {
        const facingMode = track.mediaStreamTrack.getSettings().facingMode
        await track.restartTrack({ facingMode: facingMode === 'environment' ? 'user' : 'environment' })
      }
      const nextPublication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track)
      setLocalVideoTrack(nextPublication?.track?.mediaStreamTrack ?? null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Camera switching is not available on this device.')
    }
  }

  const toggleScreenShare = async () => {
    const room = roomRef.current
    if (!room) return
    try {
      await room.localParticipant.setScreenShareEnabled(!screenSharing)
      setScreenSharing(room.localParticipant.isScreenShareEnabled)
      const publication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.ScreenShare && item.track)
      setLocalScreenTrack(publication?.track?.mediaStreamTrack ?? null)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Screen sharing is not supported in this app environment.')
    }
  }

  const userId = session?.user.id
  const participantNames = (membersByCall[currentCall?.id ?? ''] ?? []).map((member) => ({
    ...member,
    name: peers.find((peer) => peer.id === member.user_id)?.name ?? names[member.user_id] ?? (member.user_id === userId ? 'You' : 'Tikora user'),
  }))
  const activeCount = participantNames.filter((member) => member.status === 'accepted').length
  const alreadyInCurrentCall = new Set(participantNames.filter((member) => member.status === 'invited' || member.status === 'accepted').map((member) => member.user_id))
  const availablePeers = peers.filter((peer) =>
    peer.id !== userId && !alreadyInCurrentCall.has(peer.id),
  )
  const filteredPeers = availablePeers.filter((peer) =>
    !search.trim() || (peer.name + ' ' + peer.id).toLowerCase().includes(search.trim().toLowerCase()),
  )

  const selectPeer = (id: string) => setSelectedIds((current) =>
    current.includes(id) ? current.filter((value) => value !== id) : current.length < 7 ? [...current, id] : current,
  )

  const renderPeerPicker = (mode: 'create' | 'add') => (
    <div className="tikora-group-picker">
      <label className="tikora-group-search"><TikoraIcon3D name="search" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Tikora creators" /></label>
      <div className="tikora-group-picker-list">
        {filteredPeers.length === 0 ? <p className="tikora-group-empty">No additional accounts match your search.</p> : filteredPeers.map((peer) => (
          <label key={peer.id} className="tikora-group-picker-row">
            <span className="tikora-group-avatar" style={{ background: peer.color ?? 'linear-gradient(140deg,#7658d5,#259d9b)' }}>{peer.initials ?? peer.name.slice(0, 1).toUpperCase()}</span>
            <span><strong>{peer.name}</strong><small>@{peer.id.slice(0, 8)}</small></span>
            <input type="checkbox" checked={selectedIds.includes(peer.id)} onChange={() => selectPeer(peer.id)} />
          </label>
        ))}
      </div>
      <footer>
        <span>{selectedIds.length} selected · up to 7 invitees</span>
        <button type="button" className="button button-primary" disabled={!selectedIds.length || busy} onClick={() => void (mode === 'create' ? startGroupCall() : inviteMore())}>
          {busy ? 'Please wait…' : mode === 'create' ? 'Start group call' : 'Invite selected'}
        </button>
      </footer>
    </div>
  )

  if (!session) return null

  return (
    <>
      {showControls && !currentCall && <button type="button" className="tikora-group-launcher" onClick={() => { setSelectedIds([]); setSearch(''); setCreatingOpen(true); setError('') }}>
        <TikoraIcon3D name="phone" size={17} /> Group call
      </button>}

      {pendingInvitations.filter((call) => !currentCall || currentCall.id !== call.id).map((call) => (
        <section className="tikora-group-invitation" key={call.id} role="dialog" aria-label="Incoming group call">
          <div className="tikora-group-invitation-avatar"><TikoraIcon3D name="phone" size={20} /></div>
          <div><span className="eyebrow">INCOMING GROUP CALL</span><strong>{call.title || 'Tikora group call'}</strong><small>{membersByCall[call.id]?.length ?? 0} invited participants · {call.call_type === 'video' ? 'Video' : 'Voice'}</small></div>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => void respondToInvitation(call, 'accept')}>Answer</button>
          <button type="button" className="button button-soft" disabled={busy} onClick={() => void respondToInvitation(call, 'decline')}>Decline</button>
        </section>
      ))}

      {!currentCall && resumableCalls.map((call) => (
        <button type="button" key={call.id} className="tikora-group-resume" disabled={busy} onClick={() => void joinGroupCall(call)}>
          <span><strong>{call.title || 'Group call in progress'}</strong><small>Tap to reconnect · {call.call_type === 'video' ? 'Video' : 'Voice'}</small></span><span>↗</span>
        </button>
      ))}

      {currentCall && !minimized && <div className="tikora-group-backdrop" role="dialog" aria-modal="true" aria-label="Tikora group call">
        <section className="tikora-group-call-card">
          <header>
            <div><span className="eyebrow">{currentCall.status === 'active' ? 'GROUP CALL ACTIVE' : 'STARTING GROUP CALL'}</span><h2>{currentCall.title || 'Group call'}</h2><small>{activeCount} connected · up to {currentCall.max_participants}</small></div>
            <button type="button" className="tikora-group-minimize" aria-label="Minimize group call" onClick={() => setMinimized(true)}>−</button>
          </header>

          {currentCall.call_type === 'video' && <div className="tikora-group-video-grid">
            {localScreenTrack && <div className="tikora-group-shared-screen"><video autoPlay muted playsInline ref={(node) => { if (node) { node.srcObject = new MediaStream([localScreenTrack]); void node.play().catch(() => undefined) } }} /><span>Your shared screen</span></div>}
            {remoteTracks.filter((item) => item.kind === Track.Kind.Video && item.source === Track.Source.ScreenShare).map((item) => (
              <div className="tikora-group-shared-screen" key={item.id}>
                <video autoPlay playsInline ref={(node) => { if (node) { node.srcObject = new MediaStream([item.track]); void node.play().catch(() => undefined) } }} />
                <span>{peers.find((peer) => peer.id === item.identity)?.name ?? names[item.identity] ?? 'Tikora user'} · Shared screen</span>
              </div>
            ))}
            {localVideoTrack && <div className="tikora-group-video-tile"><video autoPlay muted playsInline ref={(node) => { if (node) { node.srcObject = new MediaStream([localVideoTrack]); void node.play().catch(() => undefined) } }} /><span>You</span></div>}
            {remoteTracks.filter((item) => item.kind === Track.Kind.Video && item.source !== Track.Source.ScreenShare).map((item) => (
              <div className="tikora-group-video-tile" key={item.id}>
                <video autoPlay playsInline ref={(node) => { if (node) { node.srcObject = new MediaStream([item.track]); void node.play().catch(() => undefined) } }} />
                <span>{peers.find((peer) => peer.id === item.identity)?.name ?? names[item.identity] ?? 'Tikora user'}</span>
              </div>
            ))}
            {!remoteTracks.some((item) => item.kind === Track.Kind.Video) && !localScreenTrack && <div className="tikora-group-waiting">Waiting for participants to enable video or share a screen…</div>}
          </div>}

          <div className="tikora-group-member-list">
            {participantNames.map((member) => <div key={member.id} className="tikora-group-member">
              <span className="tikora-group-avatar">{member.name.slice(0, 1).toUpperCase()}</span>
              <span><strong>{member.name}</strong><small>{member.participant_role === 'host' ? 'Host' : member.status === 'accepted' ? 'Connected' : member.status === 'invited' ? 'Invited' : member.status}</small></span>
            </div>)}
          </div>

          <div className="tikora-group-audio-elements">
            {remoteTracks.filter((item) => item.kind === Track.Kind.Audio).map((item) => <audio key={item.id} autoPlay ref={(node) => { if (node) { node.srcObject = new MediaStream([item.track]); void node.play().catch(() => undefined) } }} />)}
          </div>

          <div className="tikora-group-controls">
            <button type="button" className={muted ? 'active' : ''} onClick={() => void toggleMicrophone()}>{muted ? 'Unmute' : 'Mute'}</button>
            {currentCall.call_type === 'video' && <button type="button" className={cameraOff ? 'active' : ''} onClick={() => void toggleCamera()}>{cameraOff ? 'Turn camera on' : 'Turn camera off'}</button>}
            {currentCall.call_type === 'video' && !cameraOff && <button type="button" onClick={() => void switchCamera()}>Switch camera</button>}
            {currentCall.call_type === 'video' && <button type="button" className={screenSharing ? 'active' : ''} onClick={() => void toggleScreenShare()}>{screenSharing ? 'Stop screen share' : 'Share screen'}</button>}
            {nativeAudioRoutes.length > 0 && <div className="tikora-group-audio-route" aria-label="Call audio output">
              <span>Audio output</span>
              {nativeAudioRoutes.map((route) => <button key={route.id} type="button" className={nativeAudioRoute === route.id ? 'active' : ''} aria-pressed={nativeAudioRoute === route.id} onClick={() => void selectNativeAudioRoute(route.id)}>{route.label}</button>)}
            </div>}
            {currentCall.host_id === userId && <button type="button" onClick={() => { setSelectedIds([]); setSearch(''); setAddingOpen(true) }}>Add people</button>}
            <button type="button" className="danger" disabled={busy} onClick={() => void endOrLeave()}>{currentCall.host_id === userId ? 'End for everyone' : 'Leave call'}</button>
          </div>
          {error && <p className="tikora-group-error" role="alert">{error}</p>}
        </section>
      </div>}

      {currentCall && minimized && <div className="tikora-group-minimized">
        <button type="button" onClick={() => setMinimized(false)}><span className="tikora-group-avatar"><TikoraIcon3D name="phone" size={15} /></span><span><strong>{currentCall.title || 'Group call'}</strong><small>{activeCount} participants · Tap to expand</small></span></button>
        <button type="button" className="danger" disabled={busy} onClick={() => void endOrLeave()}>{currentCall.host_id === userId ? 'End' : 'Leave'}</button>
        <button type="button" aria-label="Expand group call" onClick={() => setMinimized(false)}>↗</button>
      </div>}

      {showControls && creatingOpen && <div className="tikora-group-create-backdrop" role="presentation">
        <section className="tikora-group-create-card" role="dialog" aria-modal="true" aria-label="Start a group call">
          <header><div><span className="eyebrow">TIKORA PHONE</span><h2>Start a group call</h2><p>Invite people to one shared voice or video room. Everyone must accept before joining.</p></div><button type="button" onClick={() => setCreatingOpen(false)} aria-label="Close group call creator">×</button></header>
          <label className="tikora-group-title-field">Call name<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="Family catch-up, project team…" /></label>
          <div className="tikora-group-call-type"><button type="button" className={callType === 'audio' ? 'active' : ''} onClick={() => setCallType('audio')}>Voice call</button><button type="button" className={callType === 'video' ? 'active' : ''} onClick={() => setCallType('video')}>Video call</button></div>
          {renderPeerPicker('create')}
          {error && <p className="tikora-group-error" role="alert">{error}</p>}
        </section>
      </div>}

      {showControls && addingOpen && currentCall && <div className="tikora-group-create-backdrop" role="presentation">
        <section className="tikora-group-create-card" role="dialog" aria-modal="true" aria-label="Add people to group call">
          <header><div><span className="eyebrow">GROUP CALL CONTROLS</span><h2>Add people</h2><p>Invite up to the room's remaining participant capacity.</p></div><button type="button" onClick={() => setAddingOpen(false)} aria-label="Close add people panel">×</button></header>
          {renderPeerPicker('add')}
          {error && <p className="tikora-group-error" role="alert">{error}</p>}
        </section>
      </div>}
    </>
  )
}
