import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Room, RoomEvent, Track, type Participant } from 'livekit-client'
import { supabase } from './lib/supabase'
import { tikoraApi } from './lib/api'
import { ProfileAvatar } from './ProfileAvatar'
import './meetwave.css'

type Meeting = {
  id: string
  host_subject: string
  title: string
  meeting_code: string
  visibility: 'private' | 'unlisted' | 'public'
  status: 'scheduled' | 'active' | 'ended' | 'cancelled'
  scheduled_at: string | null
  started_at: string | null
  created_at: string
  max_participants: number
}
type Message = { id: string; sender_subject: string; message: string; created_at: string }
type Poll = { id: string; question: string; options: string[]; status: string; created_at: string }
type Question = { id: string; question: string; anonymous: boolean; status: string; upvotes: number; created_at: string }
type ParticipantRow = { user_subject: string; role: string; status: string; joined_at: string | null }
type WaitingRow = { user_subject: string; status: string; requested_at: string }
type JoinResult = { waiting: boolean; joined?: boolean; meetingId: string; mediaConfigured?: boolean; livekitUrl?: string; token?: string }

async function meetwave<T>(action: string, values: Record<string, unknown> = {}, idempotencyKey?: string): Promise<T> {
  return tikoraApi<T>('/v1/meetwave', {
    method: 'POST',
    body: { action, ...values },
    ...(idempotencyKey ? { idempotencyKey } : {}),
  })
}

function ParticipantTile({ participant, local }: { participant: Participant; local: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const camera = participant.getTrackPublication(Track.Source.Camera)?.track
  const screen = participant.getTrackPublication(Track.Source.ScreenShare)?.track
  const video = screen || camera
  const audio = participant.getTrackPublication(Track.Source.Microphone)?.track

  useEffect(() => {
    if (!video || !videoRef.current) return
    video.attach(videoRef.current)
    return () => { if (videoRef.current) video.detach(videoRef.current) }
  }, [video])

  useEffect(() => {
    if (!audio || !audioRef.current) return
    audio.attach(audioRef.current)
    return () => { if (audioRef.current) audio.detach(audioRef.current) }
  }, [audio])

  const label = participant.name || participant.identity
  return (
    <article className="meetwave-participant-tile">
      {video && <video ref={videoRef} autoPlay playsInline muted={local} className="meetwave-video" />}
      <audio ref={audioRef} autoPlay />
      {!video && <div className="meetwave-avatar"><ProfileAvatar name={label} userId={participant.identity} className="meetwave-avatar-image" fallbackClassName="meetwave-avatar-fallback" /></div>}
      <span className="meetwave-participant-name">{label}{local ? ' · You' : ''}</span>
    </article>
  )
}

type CanonicalProfile = { userId: string | null; displayName: string; username: string; avatarUrl: string; coverUrl: string; bio: string };

export default function MeetWave({ onClose, canonicalProfile }: { onClose: () => void; canonicalProfile: CanonicalProfile }) {
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [meetingSearch, setMeetingSearch] = useState('')
  const [meetingStatus, setMeetingStatus] = useState<'all' | 'scheduled' | 'active' | 'ended' | 'cancelled'>('all')
  const [meetingSort, setMeetingSort] = useState<'newest' | 'oldest'>('newest')
  const [selectedMeetingIds, setSelectedMeetingIds] = useState<string[]>([])
  const [showHiddenMeetings, setShowHiddenMeetings] = useState(false)
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [role, setRole] = useState('')
  const [displayName, setDisplayName] = useState(canonicalProfile.displayName || 'Tikora user')
  const [title, setTitle] = useState('Quick meeting')
  const [visibility, setVisibility] = useState<'private' | 'unlisted'>('unlisted')
  const [scheduleAt, setScheduleAt] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [participants, setParticipants] = useState<ParticipantRow[]>([])
  const [waiting, setWaiting] = useState<WaitingRow[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [polls, setPolls] = useState<Poll[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [chatInput, setChatInput] = useState('')
  const [questionInput, setQuestionInput] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState('Yes,No')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [room, setRoom] = useState<Room | null>(null)
  const [mediaAvailable, setMediaAvailable] = useState(false)
  const [roomVersion, setRoomVersion] = useState(0)
  const [tab, setTab] = useState<'chat' | 'people' | 'polls' | 'qa'>('chat')
  const [handRaised, setHandRaised] = useState(false)
  const [waitingForAdmission, setWaitingForAdmission] = useState(false)
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const isHost = role === 'host'
  const canModerate = role === 'host' || role === 'co_host'
  const tiles = useMemo(() => room ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())] : [], [room, roomVersion])
  const visibleMeetings = useMemo(() => {
    const query = meetingSearch.trim().toLowerCase()
    return [...meetings]
      .filter(item => meetingStatus === 'all' || item.status === meetingStatus)
      .filter(item => !query || [item.title, item.meeting_code, item.id, item.status].some(value => value.toLowerCase().includes(query)))
      .sort((a, b) => {
        const aDate = new Date(a.scheduled_at || a.created_at).getTime()
        const bDate = new Date(b.scheduled_at || b.created_at).getTime()
        return meetingSort === 'newest' ? bDate - aDate : aDate - bDate
      })
  }, [meetings, meetingSearch, meetingStatus, meetingSort])
  const allVisibleMeetingsSelected = visibleMeetings.length > 0 && visibleMeetings.every(item => selectedMeetingIds.includes(item.id))

  const loadMeetings = useCallback(async (showHidden = false) => {
    const result = await meetwave<{ meetings: Meeting[] }>('list_meetings', { showHidden })
    setMeetings(result.meetings || [])
    setSelectedMeetingIds([])
  }, [])

  const hideSelectedMeetings = async () => {
    if (!selectedMeetingIds.length) return
    if (!window.confirm('Remove ' + selectedMeetingIds.length + ' meeting(s) from your personal list? This will not delete or cancel shared meetings.')) return
    setBusy(true); setError('')
    try {
      await meetwave('hide_meetings', { meetingIds:selectedMeetingIds })
      await loadMeetings(showHiddenMeetings)
      setNotice('Selected meetings were removed from your list. You can restore them from Hidden meetings.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not clear the selected meetings.') }
    finally { setBusy(false) }
  }

  const hideAllMeetings = async () => {
    if (!meetings.length) return
    if (!window.confirm('Clear your entire personal meeting list? Meetings will not be deleted or cancelled, and you can restore them later.')) return
    setBusy(true); setError('')
    try {
      const result = await meetwave<{ hiddenCount:number }>('hide_all_meetings')
      await loadMeetings(false)
      setShowHiddenMeetings(false)
      setNotice((result.hiddenCount ?? 0) + ' meeting(s) cleared from your personal list.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not clear your meeting list.') }
    finally { setBusy(false) }
  }

  const restoreSelectedMeetings = async () => {
    if (!selectedMeetingIds.length) return
    setBusy(true); setError('')
    try {
      const result = await meetwave<{ restoredCount:number }>('restore_meetings', { meetingIds:selectedMeetingIds })
      await loadMeetings(true)
      setNotice((result.restoredCount ?? 0) + ' meeting(s) restored to your list.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not restore the selected meetings.') }
    finally { setBusy(false) }
  }

  const toggleHiddenMeetings = async () => {
    const next = !showHiddenMeetings
    setShowHiddenMeetings(next)
    setSelectedMeetingIds([])
    setMeetingSearch('')
    setMeetingStatus('all')
    setBusy(true); setError('')
    try { await loadMeetings(next) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load hidden meetings.') }
    finally { setBusy(false) }
  }

  const restoreAllMeetings = async () => {
    if (!meetings.length) return
    setBusy(true); setError('')
    try {
      const result = await meetwave<{ restoredCount:number }>('restore_all_meetings')
      await loadMeetings(true)
      setNotice((result.restoredCount ?? 0) + ' meeting(s) restored.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not restore hidden meetings.') }
    finally { setBusy(false) }
  }

  const refreshRoom = useCallback(async (id: string) => {
    const [people, chat, pollResult, questionResult, waitingResult] = await Promise.all([
      meetwave<{ participants: ParticipantRow[] }>('list_participants', { meetingId: id }),
      meetwave<{ messages: Message[] }>('list_messages', { meetingId: id }),
      meetwave<{ polls: Poll[] }>('list_polls', { meetingId: id }),
      meetwave<{ questions: Question[] }>('list_questions', { meetingId: id }),
      canModerate ? meetwave<{ waiting: WaitingRow[] }>('list_waiting_room', { meetingId: id }).catch(() => ({ waiting: [] })) : Promise.resolve({ waiting: [] }),
    ])
    setParticipants(people.participants || [])
    setMessages(chat.messages || [])
    setPolls(pollResult.polls || [])
    setQuestions(questionResult.questions || [])
    setWaiting(waitingResult.waiting || [])
  }, [canModerate])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        if (!supabase) throw new Error('Tikora authentication is unavailable. Please reconnect and try again.')
        const { data, error: authError } = await supabase.auth.getUser()
        if (authError) throw authError
        const user = data.user
        const name = canonicalProfile.displayName || user?.user_metadata?.display_name || user?.user_metadata?.full_name || user?.user_metadata?.username || 'Tikora user'
        if (active) setDisplayName(String(name).slice(0, 120))
        await loadMeetings()
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'MeetWave could not load.')
      }
    })()
    return () => { active = false }
  }, [loadMeetings, canonicalProfile.displayName])

  useEffect(() => {
    if (!meeting || waitingForAdmission) return
    void refreshRoom(meeting.id).catch(err => setError(err instanceof Error ? err.message : 'Could not refresh meeting.'))
    pollTimer.current = setInterval(() => {
      void refreshRoom(meeting.id).catch(() => undefined)
    }, 4000)
    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current)
      pollTimer.current = null
    }
  }, [meeting?.id, waitingForAdmission, refreshRoom])

  useEffect(() => {
    if (!room) return
    const update = () => setRoomVersion(v => v + 1)
    room.on(RoomEvent.ParticipantConnected, update)
    room.on(RoomEvent.ParticipantDisconnected, update)
    room.on(RoomEvent.TrackSubscribed, update)
    room.on(RoomEvent.TrackUnsubscribed, update)
    room.on(RoomEvent.LocalTrackPublished, update)
    room.on(RoomEvent.LocalTrackUnpublished, update)
    return () => {
      room.off(RoomEvent.ParticipantConnected, update)
      room.off(RoomEvent.ParticipantDisconnected, update)
      room.off(RoomEvent.TrackSubscribed, update)
      room.off(RoomEvent.TrackUnsubscribed, update)
      room.off(RoomEvent.LocalTrackPublished, update)
      room.off(RoomEvent.LocalTrackUnpublished, update)
    }
  }, [room])

  useEffect(() => () => { void room?.disconnect() }, [room])

  const openMeeting = async (target: Meeting) => {
    setBusy(true); setError(''); setNotice('')
    try {
      const details = await meetwave<{ meeting: Meeting; role: string }>('get_meeting', { meetingId: target.id })
      setMeeting(details.meeting); setRole(details.role || '')
      const joined = await meetwave<JoinResult>('join_meeting', { meetingId: target.id })
      if (joined.waiting) {
        setWaitingForAdmission(true)
        setNotice('Your request is in the waiting room. The host must admit you before you can enter.')
        return
      }
      setWaitingForAdmission(false)
      if (joined.mediaConfigured && joined.livekitUrl && joined.token) {
        const nextRoom = new Room({ adaptiveStream: true, dynacast: true })
        try {
          await nextRoom.connect(joined.livekitUrl, joined.token)
          setRoom(nextRoom); setMediaAvailable(true)
          try { await nextRoom.localParticipant.enableCameraAndMicrophone() }
          catch { setNotice('You joined the meeting, but camera or microphone permission was not granted. You can enable devices from the meeting controls.') }
        } catch {
          await nextRoom.disconnect()
          setMediaAvailable(false)
          setNotice('You joined the meeting, but the media connection failed. Chat and collaboration remain available.')
        }
      } else {
        setMediaAvailable(false)
        setNotice('Meeting controls, chat and collaboration are available. Audio and video are unavailable because LiveKit is not configured for this meeting.')
      }
      await refreshRoom(target.id)
    } catch (err) {
      setMeeting(null)
      setError(err instanceof Error ? err.message : 'Could not join this meeting.')
    } finally { setBusy(false) }
  }

  const createMeeting = async () => {
    setBusy(true); setError('')
    try {
      const scheduledAt = scheduleAt ? new Date(scheduleAt).toISOString() : null
      const result = await meetwave<{ meeting: Meeting }>('create_meeting', {
        title: title.trim(), visibility, maxParticipants: 100, scheduledAt,
      }, crypto.randomUUID())
      await loadMeetings()
      if (!scheduledAt) await openMeeting(result.meeting)
      else { setNotice('Meeting scheduled successfully.'); setScheduleAt('') }
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create meeting.') }
    finally { setBusy(false) }
  }

  const joinByCode = async () => {
    setBusy(true); setError('')
    try {
      const result = await meetwave<{ meeting: Meeting }>('get_meeting_by_code', { meetingCode: joinCode.trim().toUpperCase() })
      await openMeeting(result.meeting)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not find that meeting.') }
    finally { setBusy(false) }
  }

  const leaveMeeting = async (endForAll = false) => {
    if (!meeting) return
    setBusy(true)
    try {
      if (waitingForAdmission) {
        // A waiting-room request has no meeting membership to leave yet.
      } else if (endForAll) {
        await meetwave('end_meeting', { meetingId: meeting.id })
      } else {
        await meetwave('leave_meeting', { meetingId: meeting.id })
      }
      await room?.disconnect()
      setRoom(null); setMeeting(null); setRole(''); setParticipants([]); setMessages([]); setWaiting([]); setWaitingForAdmission(false)
      await loadMeetings()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not leave meeting.') }
    finally { setBusy(false) }
  }

  const sendChat = async () => {
    if (!meeting || !chatInput.trim()) return
    try {
      await meetwave('send_message', { meetingId: meeting.id, message: chatInput.trim() })
      setChatInput('')
      await refreshRoom(meeting.id)
    } catch (err) { setError(err instanceof Error ? err.message : 'Message could not be sent.') }
  }

  const sendQuestion = async () => {
    if (!meeting || !questionInput.trim()) return
    try {
      await meetwave('ask_question', { meetingId: meeting.id, question: questionInput.trim() })
      setQuestionInput('')
      await refreshRoom(meeting.id)
    } catch (err) { setError(err instanceof Error ? err.message : 'Question could not be submitted.') }
  }

  const createPoll = async () => {
    if (!meeting || !pollQuestion.trim()) return
    const options = pollOptions.split(',').map(value => value.trim()).filter(Boolean)
    try {
      await meetwave('create_poll', { meetingId: meeting.id, question: pollQuestion.trim(), options, publish: true })
      setPollQuestion('')
      await refreshRoom(meeting.id)
    } catch (err) { setError(err instanceof Error ? err.message : 'Poll could not be created.') }
  }

  const inviteParticipant = async () => {
    if (!meeting || !inviteEmail.trim()) return
    try {
      const result = await meetwave<{ inviteToken: string }>('create_invitation', { meetingId: meeting.id, email: inviteEmail.trim() })
      const inviteUrl = 'https://meetwave-web.onrender.com/?invite=' + encodeURIComponent(result.inviteToken)
      setInviteLink(inviteUrl)
      setInviteEmail('')
      try { await navigator.clipboard.writeText(inviteUrl); setNotice('A secure invitation link was copied. The invited person can open it in standalone MeetWave.') }
      catch { setNotice('Invitation created. Copy the link below to share it.') }
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create the invitation.') }
  }

  const sendReaction = async (reaction: string) => {
    if (!meeting) return
    try { await meetwave('send_reaction', { meetingId: meeting.id, reaction }); setNotice('Reaction sent.') }
    catch (err) { setError(err instanceof Error ? err.message : 'Reaction could not be sent.') }
  }

  const toggleHand = async () => {
    if (!meeting) return
    const raised = !handRaised
    try { await meetwave('raise_hand', { meetingId: meeting.id, raised }); setHandRaised(raised); await refreshRoom(meeting.id) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update raised hand.') }
  }

  const reviewWaiting = async (userSubject: string, action: 'admit_participant' | 'deny_participant') => {
    if (!meeting) return
    try { await meetwave(action, { meetingId: meeting.id, userSubject }); await refreshRoom(meeting.id) }
    catch (err) { setError(err instanceof Error ? err.message : 'Waiting-room action failed.') }
  }

  const votePoll = async (pollId: string, option: number) => {
    if (!meeting) return
    try { await meetwave('vote_poll', { meetingId: meeting.id, pollId, option }); setNotice('Your vote was recorded.') }
    catch (err) { setError(err instanceof Error ? err.message : 'Vote could not be recorded.') }
  }

  const voteQuestion = async (questionId: string) => {
    if (!meeting) return
    try { await meetwave('vote_question', { meetingId: meeting.id, questionId }); await refreshRoom(meeting.id) }
    catch (err) { setError(err instanceof Error ? err.message : 'Vote could not be recorded.') }
  }

  const toggleMic = async () => {
    if (!room) return
    const enabled = muted
    await room.localParticipant.setMicrophoneEnabled(enabled)
    setMuted(!enabled)
  }
  const toggleCamera = async () => {
    if (!room) return
    const enabled = cameraOff
    await room.localParticipant.setCameraEnabled(enabled)
    setCameraOff(!enabled)
  }

  return (
    <section className="meetwave-shell" aria-label="MeetWave">
      <header className="meetwave-header">
        <div><p className="meetwave-eyebrow">TIKORA COLLABORATION</p><h1>MeetWave</h1><p>Meetings, conversations and shared sessions in Tikora.</p></div>
        <button className="meetwave-close" onClick={onClose}>Back to Tikora</button>
      </header>
      {error && <div className="meetwave-alert meetwave-error" role="alert">{error}</div>}
      {notice && <div className="meetwave-alert meetwave-notice" role="status">{notice}</div>}

      {!meeting ? <div className="meetwave-dashboard">
        <section className="meetwave-panel meetwave-create-panel">
          <span className="meetwave-kicker">START OR SCHEDULE</span><h2>Bring everyone together</h2>
          <label>Meeting name<input value={title} onChange={event => setTitle(event.target.value)} maxLength={160} /></label>
          <label>Meeting access<select value={visibility} onChange={event => setVisibility(event.target.value as 'private' | 'unlisted')}><option value="unlisted">Anyone with the meeting code</option><option value="private">Private · invited accounts only</option></select></label>
          <label>Schedule for later (optional)<input type="datetime-local" value={scheduleAt} onChange={event => setScheduleAt(event.target.value)} /></label>
          <button className="meetwave-primary" disabled={busy || !title.trim()} onClick={() => void createMeeting()}>{busy ? 'Working…' : scheduleAt ? 'Schedule meeting' : 'Start instant meeting'}</button>
          <div className="meetwave-divider"><span>OR JOIN WITH A CODE</span></div>
          <div className="meetwave-join-row"><input value={joinCode} onChange={event => setJoinCode(event.target.value.toUpperCase())} placeholder="Meeting code" maxLength={12} /><button disabled={busy || !joinCode.trim()} onClick={() => void joinByCode()}>Join</button></div>
        </section>
        <section className="meetwave-panel meetwave-meetings-panel">
          <div className="meetwave-section-heading">
            <div><span className="meetwave-kicker">YOUR WORKSPACE</span><h2>{showHiddenMeetings ? 'Hidden meetings' : 'Your meetings'}</h2></div>
            <div className="meetwave-heading-actions">
              <span className="meetwave-meeting-count">{meetings.length} {meetings.length === 1 ? 'meeting' : 'meetings'}</span>
              <button className="meetwave-refresh" disabled={busy} onClick={() => void loadMeetings(showHiddenMeetings)}>Refresh</button>
            </div>
          </div>
          <div className="meetwave-meeting-tools">
            <input aria-label="Search meetings" value={meetingSearch} onChange={event => setMeetingSearch(event.target.value)} placeholder="Search title, code or meeting ID" />
            <select aria-label="Filter meetings by status" value={meetingStatus} onChange={event => setMeetingStatus(event.target.value as typeof meetingStatus)}>
              <option value="all">All statuses</option><option value="scheduled">Upcoming</option><option value="active">Ongoing</option><option value="ended">Completed</option><option value="cancelled">Cancelled</option>
            </select>
            <select aria-label="Sort meetings" value={meetingSort} onChange={event => setMeetingSort(event.target.value as typeof meetingSort)}>
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            </select>
          </div>
          <div className="meetwave-list-actions">
            <label className="meetwave-select-all"><input type="checkbox" checked={allVisibleMeetingsSelected} disabled={!visibleMeetings.length || busy} onChange={event => setSelectedMeetingIds(event.target.checked ? [...new Set([...selectedMeetingIds, ...visibleMeetings.map(item => item.id)])] : selectedMeetingIds.filter(id => !visibleMeetings.some(item => item.id === id)))} /> Select all shown</label>
            {showHiddenMeetings ? <>
              <button disabled={busy || !selectedMeetingIds.length} onClick={() => void restoreSelectedMeetings()}>Restore selected</button>
              <button disabled={busy || !meetings.length} onClick={() => void restoreAllMeetings()}>Restore all</button>
            </> : <>
              <button disabled={busy || !selectedMeetingIds.length} onClick={() => void hideSelectedMeetings()}>Clear selected</button>
              <button className="meetwave-list-danger" disabled={busy || !meetings.length} onClick={() => void hideAllMeetings()}>Clear entire list</button>
            </>}
            <button className="meetwave-secondary-action" disabled={busy} onClick={() => void toggleHiddenMeetings()}>{showHiddenMeetings ? 'Back to meetings' : 'Hidden meetings'}</button>
          </div>
          <div className="meetwave-list-summary">{visibleMeetings.length} shown · {selectedMeetingIds.length} selected</div>
          <div className="meetwave-meeting-list" aria-label="Scrollable meeting list">
            {visibleMeetings.length ? visibleMeetings.map(item => <article className="meetwave-meeting-row" key={item.id}>
              <label className="meetwave-meeting-select"><input type="checkbox" aria-label={'Select ' + item.title} checked={selectedMeetingIds.includes(item.id)} disabled={busy} onChange={event => setSelectedMeetingIds(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} /></label>
              <div><strong>{item.title}</strong><span>{item.status} · Code {item.meeting_code}</span><span>{item.scheduled_at ? new Date(item.scheduled_at).toLocaleString() : new Date(item.created_at).toLocaleString()}</span></div>
              {showHiddenMeetings ? <button disabled={busy} onClick={() => { setSelectedMeetingIds([item.id]); void meetwave('restore_meetings', { meetingIds:[item.id] }).then(() => loadMeetings(true)).catch(err => setError(err instanceof Error ? err.message : 'Could not restore this meeting.')) }}>Restore</button> : <button disabled={busy} onClick={() => void openMeeting(item)}>Open</button>}
            </article>) : <p className="meetwave-empty">{showHiddenMeetings ? 'No hidden meetings. Your list is clear.' : 'No meetings match these filters.'}</p>}
          </div>
        </section>
      </div> : waitingForAdmission ? <section className="meetwave-panel meetwave-waiting-card"><span className="meetwave-kicker">WAITING ROOM</span><h2>Waiting for the host</h2><p>Your request has been sent. When the host admits you, check again to enter the meeting.</p><button className="meetwave-primary" disabled={busy} onClick={() => void openMeeting(meeting)}>{busy ? 'Checking…' : 'Check admission status'}</button><button className="meetwave-refresh" onClick={() => void leaveMeeting(false)}>Back to meetings</button></section> : <div className="meetwave-live-layout">
        <section className="meetwave-stage">
          <div className="meetwave-panel"><div className="meetwave-section-heading"><div><span className="meetwave-kicker">MEETING ROOM · {meeting.meeting_code}</span><h2>{meeting.title}</h2></div><span className="meetwave-live-indicator">{mediaAvailable ? 'LIVE MEDIA' : 'COLLABORATION'}</span></div>
            {mediaAvailable ? <div className="meetwave-video-grid">{tiles.map((participant, index) => <ParticipantTile key={participant.identity || index} participant={participant} local={participant === room?.localParticipant} />)}</div> : <div className="meetwave-empty">You are connected to the meeting workspace. Media status is shown above.</div>}
            <div className="meetwave-controls">
              <button disabled={!room} onClick={() => void toggleMic()}>{muted ? 'Unmute' : 'Mute'}</button>
              <button disabled={!room} onClick={() => void toggleCamera()}>{cameraOff ? 'Start video' : 'Stop video'}</button>
              <button disabled={!room} onClick={() => void room?.localParticipant.setScreenShareEnabled(true)}>Share screen</button>
              <button onClick={() => void toggleHand()}>{handRaised ? 'Lower hand' : 'Raise hand'}</button>
              {['👏','👍','❤️','😂','🎉'].map(reaction => <button key={reaction} onClick={() => void sendReaction(reaction)}>{reaction}</button>)}
              {isHost && <button className="meetwave-danger" onClick={() => void leaveMeeting(true)}>End for everyone</button>}
              {!isHost && <button onClick={() => void leaveMeeting(false)}>Leave meeting</button>}
            </div>
          </div>
          {isHost && <section className="meetwave-panel meetwave-invite-panel"><h2>Invite someone</h2><p>Send a private meeting invitation. The invitee opens it in standalone MeetWave.</p><div className="meetwave-join-row"><input type="email" value={inviteEmail} onChange={event => setInviteEmail(event.target.value)} placeholder="Invitee email address" /><button disabled={!inviteEmail.trim()} onClick={() => void inviteParticipant()}>Create invitation</button></div>{inviteLink && <div className="meetwave-join-row"><input value={inviteLink} readOnly aria-label="Meeting invitation link" /><button onClick={() => void navigator.clipboard.writeText(inviteLink)}>Copy link</button></div>}</section>}
          {waiting.length > 0 && canModerate && <section className="meetwave-panel"><h2>Waiting room</h2>{waiting.map(item => <div className="meetwave-meeting-row" key={item.user_subject}><span>{item.user_subject.slice(0, 12)}</span><div><button onClick={() => void reviewWaiting(item.user_subject, 'admit_participant')}>Admit</button><button onClick={() => void reviewWaiting(item.user_subject, 'deny_participant')}>Deny</button></div></div>)}</section>}
        </section>
        <aside className="meetwave-panel meetwave-chat">
          <div className="meetwave-controls">{(['chat','people','polls','qa'] as const).map(value => <button className={tab === value ? 'is-active' : ''} key={value} onClick={() => setTab(value)}>{value === 'qa' ? 'Q&A' : value[0].toUpperCase() + value.slice(1)}</button>)}</div>
          {tab === 'chat' && <><div className="meetwave-chat-history">{messages.map(item => <article key={item.id}><small>{item.sender_subject === participants.find(p => p.user_subject === item.sender_subject)?.user_subject ? item.sender_subject.slice(0, 12) : item.sender_subject.slice(0, 12)} · {new Date(item.created_at).toLocaleTimeString()}</small><p>{item.message}</p></article>)}</div><div className="meetwave-chat-compose"><input value={chatInput} onChange={event => setChatInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void sendChat() }} placeholder="Message everyone…" /><button onClick={() => void sendChat()}>Send</button></div></>}
          {tab === 'people' && <div className="meetwave-chat-history">{participants.map(person => <article key={person.user_subject}><strong>{person.user_subject === participants[0]?.user_subject && person.role === 'host' ? displayName : person.user_subject.slice(0, 12)}</strong><p>{person.role} · {person.status}</p></article>)}</div>}
          {tab === 'polls' && <div className="meetwave-chat-history">{canModerate && <div className="meetwave-create-panel"><label>Poll question<input value={pollQuestion} onChange={event => setPollQuestion(event.target.value)} /></label><label>Options (comma separated)<input value={pollOptions} onChange={event => setPollOptions(event.target.value)} /></label><button className="meetwave-primary" onClick={() => void createPoll()}>Publish poll</button></div>}{polls.map(poll => <article key={poll.id}><strong>{poll.question}</strong>{poll.options.map((option, index) => <button className="meetwave-refresh" key={index} onClick={() => void votePoll(poll.id, index)}>{option}</button>)}<small>{poll.status}</small></article>)}</div>}
          {tab === 'qa' && <><div className="meetwave-chat-history">{questions.map(question => <article key={question.id}><strong>{question.anonymous ? 'Anonymous' : 'Participant'}</strong><p>{question.question}</p><button className="meetwave-refresh" onClick={() => void voteQuestion(question.id)}>▲ {question.upvotes}</button></article>)}</div><div className="meetwave-chat-compose"><input value={questionInput} onChange={event => setQuestionInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void sendQuestion() }} placeholder="Ask a question…" /><button onClick={() => void sendQuestion()}>Ask</button></div></>}
        </aside>
      </div>}
    </section>
  )
}
