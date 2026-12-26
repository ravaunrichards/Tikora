import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './live-operations-center.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type Tab = 'Overview' | 'Schedule' | 'Moderation' | 'Analytics' | 'Battle history' | 'LIVE PRO'
type ScheduleRow = {
  id: string
  title: string
  description: string
  category: string
  audience: 'public' | 'followers' | 'private'
  scheduled_at: string
  cover_path: string | null
}
type RoomMeta = {
  id: string
  title: string
  description: string
  category: string
  cover_path: string | null
  chat_slow_mode_seconds: number
  followers_only_chat: boolean
  chat_word_filter: string[]
  audience: 'public' | 'followers' | 'private'
}
type ModeratorRow = {
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  granted_at: string
}
type ChatRow = {
  id: string
  user_id: string
  body: string
  created_at: string
  is_pinned: boolean
}
type Analytics = {
  unique_viewers: number
  concurrent_viewers: number
  peak_concurrent_viewers: number
  total_watch_seconds: number
  average_watch_seconds: number
  gift_coins: number
  gift_count: number
  chat_messages: number
  reactions: number
  shares: number
  duration_seconds: number
  live_pro: boolean
}
type BattleResult = {
  battle_id: string
  battle_type: 'individual' | 'team'
  winner_team: 'a' | 'b' | 'tie' | null
  team_a_score: number
  team_b_score: number
  participant_snapshot: Array<{ user_id?: string; username?: string; team?: string }>
  completed_at: string
}
type ScheduledLaunch = Pick<ScheduleRow, 'id' | 'title' | 'description' | 'category' | 'audience' | 'scheduled_at'>

const categories = ['Community', 'Music', 'Gaming', 'Talk & podcasts', 'Education', 'Lifestyle', 'Sports', 'Culture', 'Entertainment', 'Business']
const secondsOptions = [0, 5, 10, 15, 30, 60, 120]

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remainder = total % 60
  return hours ? hours + 'h ' + minutes + 'm' : minutes + 'm ' + remainder + 's'
}

function uploadExtension(file: File) {
  if (file.type === 'image/jpeg') return 'jpg'
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  throw new Error('LIVE covers must be JPG, PNG or WebP images.')
}

export default function LiveOperationsCenter({
  open,
  roomId,
  isHost,
  canModerate,
  session,
  onClose,
  onNotify,
  onStartScheduled,
}: {
  open: boolean
  roomId?: string | null
  isHost: boolean
  canModerate: boolean
  session: Session | null
  onClose: () => void
  onNotify: (message: string) => void
  onStartScheduled: (schedule: ScheduledLaunch) => void
}) {
  const [tab, setTab] = useState<Tab>(roomId ? 'Overview' : 'Schedule')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [roomMeta, setRoomMeta] = useState<RoomMeta | null>(null)
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [moderators, setModerators] = useState<ModeratorRow[]>([])
  const [messages, setMessages] = useState<ChatRow[]>([])
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [battleHistory, setBattleHistory] = useState<BattleResult[]>([])
  const [isLivePro, setIsLivePro] = useState(false)

  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [metaCategory, setMetaCategory] = useState('Community')
  const [metaCover, setMetaCover] = useState<File | null>(null)

  const [scheduleTitle, setScheduleTitle] = useState('')
  const [scheduleDescription, setScheduleDescription] = useState('')
  const [scheduleCategory, setScheduleCategory] = useState('Community')
  const [scheduleAudience, setScheduleAudience] = useState<'public' | 'followers' | 'private'>('public')
  const [scheduleAt, setScheduleAt] = useState(() => {
    const date = new Date(Date.now() + 60 * 60 * 1000)
    date.setMinutes(0, 0, 0)
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  })
  const [scheduleNotifyFollowers, setScheduleNotifyFollowers] = useState(true)
  const [scheduleCover, setScheduleCover] = useState<File | null>(null)

  const [slowMode, setSlowMode] = useState(0)
  const [followersOnly, setFollowersOnly] = useState(false)
  const [blockedWordsDraft, setBlockedWordsDraft] = useState('')
  const [moderatorUsername, setModeratorUsername] = useState('')
  const [moderationBusyId, setModerationBusyId] = useState('')

  const client = supabase as unknown as any
  const hasRoom = Boolean(roomId && session?.user.id)

  const loadSchedules = useCallback(async () => {
    if (!client || !session) return
    const { data, error: resultError } = await client
      .from('live_broadcast_schedules')
      .select('id,title,description,category,audience,scheduled_at,cover_path')
      .eq('host_id', session.user.id)
      .eq('status', 'scheduled')
      .gt('scheduled_at', new Date().toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(20)
    if (resultError) throw resultError
    setSchedules((data ?? []) as ScheduleRow[])
  }, [client, session])

  const loadRoom = useCallback(async () => {
    if (!client || !session || !roomId) return
    const { data, error: roomError } = await client
      .from('live_rooms')
      .select('id,title,description,category,cover_path,chat_slow_mode_seconds,followers_only_chat,chat_word_filter,audience')
      .eq('id', roomId)
      .eq('status', 'live')
      .maybeSingle()
    if (roomError) throw roomError
    if (!data) throw new Error('This LIVE room is no longer active or your account does not have room access.')
    const room = data as RoomMeta
    setRoomMeta(room)
    setMetaTitle(room.title)
    setMetaDescription(room.description ?? '')
    setMetaCategory(room.category || 'Community')
    setSlowMode(Number(room.chat_slow_mode_seconds ?? 0))
    setFollowersOnly(Boolean(room.followers_only_chat))
    setBlockedWordsDraft((room.chat_word_filter ?? []).join(', '))
  }, [client, session, roomId])

  const loadModerators = useCallback(async () => {
    if (!client || !roomId) return
    const { data, error: resultError } = await client.rpc('get_tikora_live_moderators', { p_room_id: roomId })
    if (resultError) throw resultError
    setModerators((data ?? []) as ModeratorRow[])
  }, [client, roomId])

  const loadMessages = useCallback(async () => {
    if (!client || !roomId) return
    const { data, error: resultError } = await client
      .from('live_chat_messages')
      .select('id,user_id,body,created_at,is_pinned')
      .eq('room_id', roomId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(15)
    if (resultError) throw resultError
    setMessages(((data ?? []) as ChatRow[]).reverse())
  }, [client, roomId])

  const loadAnalytics = useCallback(async () => {
    if (!client || !roomId) return
    const { data, error: resultError } = await client.rpc('get_tikora_live_analytics', { p_room_id: roomId })
    if (resultError) throw resultError
    setAnalytics(data as Analytics)
  }, [client, roomId])

  const loadBattleHistory = useCallback(async () => {
    if (!client || !roomId) return
    const { data, error: resultError } = await client
      .from('live_battle_results')
      .select('battle_id,battle_type,winner_team,team_a_score,team_b_score,participant_snapshot,completed_at')
      .eq('room_id', roomId)
      .order('completed_at', { ascending: false })
      .limit(20)
    if (resultError) throw resultError
    setBattleHistory((data ?? []) as BattleResult[])
  }, [client, roomId])

  const refresh = useCallback(async () => {
    if (!open || !session) return
    setLoading(true)
    setError('')
    const jobs: Array<Promise<unknown>> = []
    if (isHost) jobs.push(loadSchedules())
    if (hasRoom) jobs.push(loadRoom())
    if (hasRoom && canModerate) jobs.push(loadModerators(), loadMessages(), loadAnalytics(), loadBattleHistory())
    jobs.push((async () => {
      if (!client) return
      const { data, error: proError } = await client.rpc('is_tikora_live_pro')
      if (proError) throw proError
      setIsLivePro(Boolean(data))
    })())
    const results = await Promise.allSettled(jobs)
    const firstError = results.find((result) => result.status === 'rejected') as PromiseRejectedResult | undefined
    if (firstError) setError(firstError.reason instanceof Error ? firstError.reason.message : 'Some LIVE control-room data could not be loaded.')
    setLoading(false)
  }, [open, session, hasRoom, isHost, canModerate, client, loadSchedules, loadRoom, loadModerators, loadMessages, loadAnalytics, loadBattleHistory])

  useEffect(() => {
    if (!open) return
    setTab(roomId ? 'Overview' : 'Schedule')
    void refresh()
  }, [open, roomId, refresh])

  const coverPreview = useMemo(() => metaCover ? URL.createObjectURL(metaCover) : '', [metaCover])
  const scheduleCoverPreview = useMemo(() => scheduleCover ? URL.createObjectURL(scheduleCover) : '', [scheduleCover])

  useEffect(() => () => { if (coverPreview) URL.revokeObjectURL(coverPreview) }, [coverPreview])
  useEffect(() => () => { if (scheduleCoverPreview) URL.revokeObjectURL(scheduleCoverPreview) }, [scheduleCoverPreview])

  async function uploadCover(file: File | null): Promise<string | null> {
    if (!file) return null
    if (!session || !client) throw new Error('Sign in before uploading a LIVE cover.')
    if (file.size > 4 * 1024 * 1024) throw new Error('LIVE covers must be no larger than 4 MB.')
    const extension = uploadExtension(file)
    const path = session.user.id + '/' + crypto.randomUUID() + '.' + extension
    const { error: uploadError } = await client.storage.from('tikora-live-covers').upload(path, file, {
      contentType: file.type, upsert: false, cacheControl: '3600',
    })
    if (uploadError) throw uploadError
    return path
  }

  async function saveLiveMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !roomId || !isHost || saving) return
    setSaving(true)
    setError('')
    try {
      const coverPath = metaCover ? await uploadCover(metaCover) : roomMeta?.cover_path ?? null
      const { error: saveError } = await client.rpc('update_tikora_live_broadcast_metadata', {
        p_room_id: roomId, p_title: metaTitle, p_description: metaDescription,
        p_category: metaCategory, p_cover_path: coverPath,
      })
      if (saveError) throw saveError
      setMetaCover(null)
      await refresh()
      onNotify('LIVE title, description, category and cover updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'LIVE metadata could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function createSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !session || !isHost || saving) return
    setSaving(true)
    setError('')
    try {
      const coverPath = await uploadCover(scheduleCover)
      const { error: scheduleError } = await client.rpc('schedule_tikora_live_broadcast', {
        p_title: scheduleTitle, p_description: scheduleDescription, p_category: scheduleCategory,
        p_audience: scheduleAudience, p_scheduled_at: new Date(scheduleAt).toISOString(),
        p_notify_followers: scheduleNotifyFollowers, p_cover_path: coverPath,
      })
      if (scheduleError) throw scheduleError
      setScheduleTitle('')
      setScheduleDescription('')
      setScheduleCover(null)
      await loadSchedules()
      onNotify('LIVE scheduled successfully. Eligible followers and viewers who set a reminder will be notified before it starts.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The LIVE could not be scheduled.')
    } finally {
      setSaving(false)
    }
  }

  async function cancelSchedule(scheduleId: string) {
    if (!client || !isHost || saving) return
    setSaving(true)
    try {
      const { data, error: cancelError } = await client.rpc('cancel_tikora_live_broadcast_schedule', { p_schedule_id: scheduleId })
      if (cancelError) throw cancelError
      if (!data) throw new Error('This scheduled LIVE has already started or was cancelled.')
      await loadSchedules()
      onNotify('Scheduled LIVE cancelled.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The scheduled LIVE could not be cancelled.')
    } finally {
      setSaving(false)
    }
  }

  async function saveChatControls(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !roomId || !isHost || saving) return
    setSaving(true)
    setError('')
    try {
      const words = [...new Set(blockedWordsDraft.split(/[\n,]/).map((word) => word.trim().toLowerCase()).filter(Boolean))]
      const { error: saveError } = await client.rpc('update_tikora_live_chat_controls', {
        p_room_id: roomId, p_slow_mode_seconds: slowMode,
        p_followers_only: followersOnly, p_word_filter: words,
      })
      if (saveError) throw saveError
      await loadRoom()
      onNotify('LIVE chat moderation settings saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'LIVE chat controls could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function addModerator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !roomId || !isHost || !moderatorUsername.trim() || saving) return
    setSaving(true)
    try {
      const { error: addError } = await client.rpc('add_tikora_live_moderator', {
        p_room_id: roomId, p_username: moderatorUsername.trim(),
      })
      if (addError) throw addError
      setModeratorUsername('')
      await loadModerators()
      onNotify('LIVE moderator appointed.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Moderator could not be appointed.')
    } finally {
      setSaving(false)
    }
  }

  async function removeModerator(userId: string) {
    if (!client || !roomId || !isHost || saving) return
    setSaving(true)
    try {
      const { error: removeError } = await client.rpc('remove_tikora_live_moderator', {
        p_room_id: roomId, p_user_id: userId,
      })
      if (removeError) throw removeError
      await loadModerators()
      onNotify('Moderator permissions revoked.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Moderator permissions could not be revoked.')
    } finally {
      setSaving(false)
    }
  }

  async function moderateMessage(messageId: string, action: 'remove' | 'pin' | 'unpin') {
    if (!client || !canModerate || moderationBusyId) return
    setModerationBusyId(messageId + action)
    try {
      const { error: moderationError } = await client.rpc('moderate_tikora_live_chat_message', {
        p_message_id: messageId, p_action: action,
      })
      if (moderationError) throw moderationError
      await loadMessages()
      onNotify(action === 'remove' ? 'LIVE chat message removed.' : action === 'pin' ? 'LIVE chat message pinned.' : 'LIVE chat message unpinned.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'LIVE chat moderation could not be completed.')
    } finally {
      setModerationBusyId('')
    }
  }

  async function shareLive() {
    if (!client || !roomId) return
    const link = window.location.origin + '/?live=' + encodeURIComponent(roomId)
    try {
      await navigator.clipboard.writeText(link)
      const { error: eventError } = await client.rpc('record_tikora_live_broadcast_share', { p_room_id: roomId })
      if (eventError) throw eventError
      onNotify('LIVE link copied. Share it with your community.')
      await loadAnalytics()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The LIVE link could not be shared.')
    }
  }

  if (!open) return null

  return (
    <div className="modal-backdrop live-operations-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal-card live-operations-modal" role="dialog" aria-modal="true" aria-labelledby="live-operations-title">
        <header className="live-operations-heading">
          <div>
            <div className="eyebrow">TIKORA BROADCAST OPERATIONS</div>
            <h2 id="live-operations-title">LIVE Control Room</h2>
            <p>{isHost ? 'Manage the broadcast, scheduling, safety, performance and battle records from one place.' : 'Moderator access: manage chat safety, pin or remove messages, and review broadcast performance.'}</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close LIVE Control Room">×</button>
        </header>
        <nav className="live-operations-tabs" aria-label="LIVE Control Room sections">
          {((isHost ? ['Overview', 'Schedule', 'Moderation', 'Analytics', 'Battle history', 'LIVE PRO'] : ['Overview', 'Moderation', 'Analytics', 'Battle history', 'LIVE PRO']) as Tab[]).map((item) => (
            <button key={item} type="button" className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>
          ))}
        </nav>
        {error && <div className="live-operations-error" role="alert">{error}</div>}
        {loading && <p className="live-operations-loading">Loading secure LIVE data…</p>}

        {tab === 'Overview' && (
          <div className="live-operations-panel">
            {!roomId || !roomMeta ? <div className="live-operations-empty">Open the Control Room from your active broadcast to manage its settings.</div> : <>
              <div className="live-operations-summary">
                <span className="live-operations-live-pill"><i /> ON AIR</span>
                <strong>{roomMeta.title}</strong>
                <span>{roomMeta.category} · {roomMeta.audience.replaceAll('_', ' ')}</span>
              </div>
              {!isHost && <p className="live-operations-help">Broadcast metadata and cover changes are reserved for the LIVE host. You can share the room and use the Moderation tab.</p>}
              <form className="live-operations-form" onSubmit={saveLiveMetadata}>
                <div className="live-operations-form-heading"><h3>Broadcast details</h3><p>Update the live title and discovery metadata.</p></div>
                <label>LIVE title<input className="text-field" value={metaTitle} onChange={(event) => setMetaTitle(event.target.value)} maxLength={80} required disabled={!isHost} /></label>
                <label>Description<textarea className="text-field" value={metaDescription} onChange={(event) => setMetaDescription(event.target.value)} rows={3} maxLength={500} placeholder="Tell viewers what this LIVE is about." disabled={!isHost} /></label>
                <label>Category<select className="text-field" value={metaCategory} onChange={(event) => setMetaCategory(event.target.value)} disabled={!isHost}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                <label>Cover image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setMetaCover(event.target.files?.[0] ?? null)} disabled={!isHost} /></label>
                {coverPreview && <img className="live-operations-cover-preview" src={coverPreview} alt="New LIVE cover preview" />}
                <button className="button button-primary full-button" type="submit" disabled={saving || !isHost}>{saving ? 'Saving…' : 'Save broadcast details'}</button>
              </form>
              <div className="live-operations-actions">
                <button type="button" className="button button-outline" onClick={() => void shareLive()}>Copy and share LIVE link</button>
                <button type="button" className="button button-soft" onClick={() => void refresh()}>Refresh Control Room</button>
              </div>
            </>}
          </div>
        )}

        {tab === 'Schedule' && (
          <div className="live-operations-panel live-schedule-panel">
            <div className="live-operations-form-heading"><h3>Schedule a broadcast</h3><p>Publish a future LIVE event. Scheduling does not start your camera or microphone.</p></div>
            <form className="live-operations-form" onSubmit={createSchedule}>
              <label>LIVE title<input className="text-field" value={scheduleTitle} onChange={(event) => setScheduleTitle(event.target.value)} maxLength={80} required placeholder="Name your upcoming LIVE" /></label>
              <label>Description<textarea className="text-field" value={scheduleDescription} onChange={(event) => setScheduleDescription(event.target.value)} rows={3} maxLength={500} placeholder="What should viewers expect?" /></label>
              <div className="live-operations-two-columns">
                <label>Category<select className="text-field" value={scheduleCategory} onChange={(event) => setScheduleCategory(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                <label>Audience<select className="text-field" value={scheduleAudience} onChange={(event) => setScheduleAudience(event.target.value as typeof scheduleAudience)}><option value="public">Public</option><option value="followers">Followers</option><option value="private">Private</option></select></label>
              </div>
              <label>Start date and time<input className="text-field" type="datetime-local" value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} min={new Date(Date.now() + 5 * 60_000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0,16)} required /></label>
              <label>Cover image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setScheduleCover(event.target.files?.[0] ?? null)} /></label>
              {scheduleCoverPreview && <img className="live-operations-cover-preview" src={scheduleCoverPreview} alt="Scheduled LIVE cover preview" />}
              <label className="live-operations-check"><input type="checkbox" checked={scheduleNotifyFollowers} onChange={(event) => setScheduleNotifyFollowers(event.target.checked)} /> Notify followers 10 minutes before the broadcast.</label>
              <button className="button button-primary full-button" type="submit" disabled={saving}>{saving ? 'Scheduling…' : 'Schedule LIVE'}</button>
            </form>
            <div className="live-operations-form-heading live-upcoming-heading"><h3>Your upcoming broadcasts</h3><p>{schedules.length} scheduled · {isLivePro ? '20' : '5'} event limit</p></div>
            <div className="live-upcoming-list">
              {schedules.map((schedule) => (
                <article className="live-upcoming-item" key={schedule.id}>
                  <div><strong>{schedule.title}</strong><span>{new Date(schedule.scheduled_at).toLocaleString()} · {schedule.category} · {schedule.audience}</span><small>{schedule.description}</small></div>
                  <div className="live-upcoming-actions">
                    <button type="button" className="button button-outline" onClick={() => onStartScheduled(schedule)}>Start now</button>
                    <button type="button" className="live-operations-text-button danger" disabled={saving} onClick={() => void cancelSchedule(schedule.id)}>Cancel</button>
                  </div>
                </article>
              ))}
              {!loading && schedules.length === 0 && <div className="live-operations-empty">No upcoming broadcasts are scheduled.</div>}
            </div>
          </div>
        )}

        {tab === 'Moderation' && (
          <div className="live-operations-panel">
            {!roomId ? <div className="live-operations-empty">Moderation tools become available from an active LIVE Control Room.</div> : <>
              <div className="live-operations-form-heading"><h3>Chat safety controls</h3><p>Server-enforced controls apply to every chat client in this room.</p></div>
              <form className="live-operations-form" onSubmit={saveChatControls}>
                <label>Slow mode<select className="text-field" value={slowMode} onChange={(event) => setSlowMode(Number(event.target.value))} disabled={!isHost}>{secondsOptions.map((seconds) => <option key={seconds} value={seconds}>{seconds === 0 ? 'Off' : seconds + ' seconds between messages'}</option>)}</select></label>
                <label className="live-operations-check"><input type="checkbox" checked={followersOnly} onChange={(event) => setFollowersOnly(event.target.checked)} disabled={!isHost} /> Followers-only chat.</label>
                <label>Filtered words<textarea className="text-field" rows={3} value={blockedWordsDraft} onChange={(event) => setBlockedWordsDraft(event.target.value)} placeholder="Enter words separated by commas or new lines." disabled={!isHost} /></label>
                <small className="live-operations-help">Up to 50 words. Only the host changes room-wide safety settings; appointed moderators can remove or pin individual chat messages.</small>
                <button className="button button-primary full-button" type="submit" disabled={saving || !isHost}>{saving ? 'Saving…' : 'Save moderation controls'}</button>
              </form>
              <div className="live-operations-form-heading"><h3>Moderators</h3><p>Moderators can remove and pin chat messages. They do not publish camera or microphone tracks.</p></div>
              {isHost && <form className="live-operations-inline-form" onSubmit={addModerator}>
                <input className="text-field" value={moderatorUsername} onChange={(event) => setModeratorUsername(event.target.value)} placeholder="Tikora username" aria-label="Tikora username" maxLength={25} />
                <button className="button button-outline" type="submit" disabled={saving || !moderatorUsername.trim()}>Add moderator</button>
              </form>}
              <div className="live-operations-moderators">
                {moderators.map((moderator) => <div key={moderator.user_id}><span className="live-operations-avatar">{(moderator.display_name || moderator.username).slice(0,2).toUpperCase()}</span><span><strong>{moderator.display_name || moderator.username}</strong><small>@{moderator.username}</small></span>{isHost && <button type="button" className="live-operations-text-button danger" onClick={() => void removeModerator(moderator.user_id)} disabled={saving}>Remove</button>}</div>)}
                {!moderators.length && <p className="live-operations-empty">No moderators have been appointed.</p>}
              </div>
              <div className="live-operations-form-heading"><h3>Recent chat moderation</h3><p>Remove unsafe messages or pin an important community notice.</p></div>
              <div className="live-operations-chat-list">
                {messages.map((message) => <article key={message.id}>
                  <div><strong>{message.body}</strong><small>{new Date(message.created_at).toLocaleTimeString()} · {message.user_id.slice(0,8)}</small></div>
                  <div className="live-operations-chat-actions">
                    <button type="button" className="live-operations-text-button" disabled={Boolean(moderationBusyId)} onClick={() => void moderateMessage(message.id,message.is_pinned ? 'unpin' : 'pin')}>{moderationBusyId === message.id+'pin' || moderationBusyId === message.id+'unpin' ? 'Saving…' : message.is_pinned ? 'Unpin' : 'Pin'}</button>
                    <button type="button" className="live-operations-text-button danger" disabled={Boolean(moderationBusyId)} onClick={() => void moderateMessage(message.id,'remove')}>{moderationBusyId === message.id+'remove' ? 'Removing…' : 'Remove'}</button>
                  </div>
                </article>)}
                {!messages.length && <p className="live-operations-empty">No recent chat messages.</p>}
              </div>
            </>}
          </div>
        )}

        {tab === 'Analytics' && (
          <div className="live-operations-panel">
            {!roomId || !analytics ? <div className="live-operations-empty">Broadcast analytics are available after opening the Control Room from an active LIVE.</div> : <>
              <div className="live-operations-form-heading"><h3>Broadcast performance</h3><p>Metrics are calculated from authenticated viewer heartbeats, the gift ledger, chat and engagement records.</p></div>
              <div className="live-analytics-grid">
                <article><span>Unique viewers</span><strong>{Number(analytics.unique_viewers).toLocaleString()}</strong></article>
                <article><span>Watching now</span><strong>{Number(analytics.concurrent_viewers).toLocaleString()}</strong></article>
                <article><span>Peak concurrent</span><strong>{Number(analytics.peak_concurrent_viewers).toLocaleString()}</strong></article>
                <article><span>Average watch</span><strong>{formatDuration(analytics.average_watch_seconds)}</strong></article>
                <article><span>Total watch time</span><strong>{formatDuration(analytics.total_watch_seconds)}</strong></article>
                <article><span>Gift coins</span><strong><TikoraIcon3D name="coin" size={16} /> {Number(analytics.gift_coins).toLocaleString()}</strong></article>
                <article><span>Gifts received</span><strong>{Number(analytics.gift_count).toLocaleString()}</strong></article>
                <article><span>Chat messages</span><strong>{Number(analytics.chat_messages).toLocaleString()}</strong></article>
                <article><span>Reactions</span><strong>{Number(analytics.reactions).toLocaleString()}</strong></article>
                <article><span>Shares</span><strong>{Number(analytics.shares).toLocaleString()}</strong></article>
                <article><span>LIVE duration</span><strong>{formatDuration(analytics.duration_seconds)}</strong></article>
              </div>
              <p className="live-operations-help">Peak concurrent viewers is based on recorded 90-second heartbeat windows. It is not a provider-side exact audience count.</p>
              <button type="button" className="button button-outline" onClick={() => void loadAnalytics()}>Refresh analytics</button>
            </>}
          </div>
        )}

        {tab === 'Battle history' && (
          <div className="live-operations-panel">
            {!roomId ? <div className="live-operations-empty">Battle history is associated with the active broadcast room.</div> : <>
              <div className="live-operations-form-heading"><h3>LIVE battle results</h3><p>Completed matches and final server-recorded scores.</p></div>
              <div className="live-battle-history-list">
                {battleHistory.map((result) => <article key={result.battle_id}>
                  <div><strong>{result.battle_type === 'individual' ? 'Individual battle' : 'Team battle'}</strong><small>{new Date(result.completed_at).toLocaleString()}</small></div>
                  <div className="live-battle-history-score"><strong>{Number(result.team_a_score).toLocaleString()}</strong><span>VS</span><strong>{Number(result.team_b_score).toLocaleString()}</strong></div>
                  <span className="live-battle-history-winner">{result.winner_team === 'tie' ? 'Draw' : result.winner_team === 'a' ? 'Team A won' : result.winner_team === 'b' ? 'Team B won' : 'Result unavailable'}</span>
                  <small>{Array.isArray(result.participant_snapshot) ? result.participant_snapshot.length + ' recorded participants' : ''}</small>
                </article>)}
                {!battleHistory.length && <div className="live-operations-empty">No completed battles have been recorded for this LIVE room.</div>}
              </div>
              <button type="button" className="button button-outline" onClick={() => void loadBattleHistory()}>Refresh battle history</button>
            </>}
          </div>
        )}

        {tab === 'LIVE PRO' && (
          <div className="live-operations-panel live-pro-panel">
            <div className={isLivePro ? 'live-pro-membership active' : 'live-pro-membership'}>
              <span className="live-pro-mark">PRO</span>
              <div><strong>{isLivePro ? 'LIVE PRO is active' : 'LIVE PRO is not assigned'}</strong><p>{isLivePro ? 'This account has the current Tikora LIVE PRO entitlement.' : 'This account does not currently have the LIVE PRO entitlement.'}</p></div>
            </div>
            <div className="live-pro-feature-list">
              <article><strong>Professional scheduling</strong><span>Up to 20 upcoming LIVE events with LIVE PRO; standard accounts can schedule up to 5.</span></article>
              <article><strong>Creator analytics</strong><span>Viewer concurrency, watch time, retention proxy, gifts, chat, reactions and share metrics.</span></article>
              <article><strong>Broadcast production</strong><span>High-quality publishing and independent multi-host layouts continue to use the existing LiveKit publisher permissions.</span></article>
              <article><strong>Replay production</strong><span>Recording still depends on LiveKit Egress, S3-compatible storage, webhook delivery and account storage limits.</span></article>
            </div>
            <p className="live-operations-help">LIVE PRO is currently an administrator-assigned entitlement in this repository. No self-service subscription checkout or recurring billing flow is connected to this badge yet.</p>
          </div>
        )}
        <footer className="live-operations-footer">
          <span>{canModerate ? 'Host and moderator permissions are enforced by Supabase policies and server-side functions.' : 'Room-level controls are enforced by Supabase policies and server-side functions.'}</span>
          <button type="button" className="button button-soft" onClick={onClose}>Close</button>
        </footer>
      </section>
    </div>
  )
}
