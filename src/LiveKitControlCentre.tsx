import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './livekit-control-centre.css'

type ControlResponse = { ok?: boolean; error?: string; code?: string; data?: unknown }
type LiveRoom = { name: string; sid?: string; numParticipants?: number; creationTime?: string | number }
type Participant = { identity: string; name?: string; state?: string; joinedAt?: string | number; tracks?: Array<{ sid?: string; type?: string; source?: string; muted?: boolean; name?: string }> }
type Egress = { egressId: string; roomName?: string; status?: string; startedAt?: string | number; error?: string }
type Ingress = { ingressId: string; name?: string; roomName?: string; participantIdentity?: string; state?: { status?: string } }

function date(value?: string | number) {
  if (!value) return '—'
  const parsed = typeof value === 'number' ? new Date(value < 1e12 ? value * 1000 : value) : new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString()
}

export default function LiveKitControlCentre() {
  const [rooms, setRooms] = useState<LiveRoom[]>([])
  const [participants, setParticipants] = useState<Participant[]>([])
  const [egresses, setEgresses] = useState<Egress[]>([])
  const [ingresses, setIngresses] = useState<Ingress[]>([])
  const [selectedRoom, setSelectedRoom] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [connection, setConnection] = useState<{ configured: boolean; connected: boolean } | null>(null)

  const call = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    if (!supabase) throw new Error('Tikora Supabase connection is unavailable.')
    const { data, error: invokeError } = await supabase.functions.invoke('livekit-admin-control', { body: { action, payload } })
    if (invokeError) throw new Error(invokeError.message)
    const response = data as ControlResponse | null
    if (!response?.ok) throw new Error(response?.error || 'LiveKit administration request failed.')
    return response.data as Record<string, unknown> | undefined
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const health = await call('health')
      const state = health as { configured: boolean; connected: boolean }
      setConnection(state)
      if (!state.configured || !state.connected) {
        setRooms([])
        setParticipants([])
        setEgresses([])
        setIngresses([])
        setLoading(false)
        return
      }
    } catch (cause) {
      setConnection({ configured: true, connected: false })
      setError(cause instanceof Error ? cause.message : 'LiveKit connection health could not be checked.')
      setLoading(false)
      return
    }
    const jobs = await Promise.allSettled([call('list_rooms'), call('list_egress'), call('list_ingress')])
    const failures: string[] = []
    if (jobs[0].status === 'fulfilled') setRooms((jobs[0].value?.rooms || []) as LiveRoom[])
    else failures.push(jobs[0].reason instanceof Error ? jobs[0].reason.message : 'Rooms could not be loaded.')
    if (jobs[1].status === 'fulfilled') setEgresses((jobs[1].value?.items || []) as Egress[])
    else failures.push(jobs[1].reason instanceof Error ? jobs[1].reason.message : 'Egress could not be loaded.')
    if (jobs[2].status === 'fulfilled') setIngresses((jobs[2].value?.items || []) as Ingress[])
    else failures.push(jobs[2].reason instanceof Error ? jobs[2].reason.message : 'Ingress could not be loaded.')
    setError(failures.join(' · '))
    setLoading(false)
  }, [call])

  const loadParticipants = useCallback(async (roomName: string) => {
    setBusy('participants')
    setError('')
    try {
      const result = await call('list_participants', { roomName })
      setSelectedRoom(roomName)
      setParticipants((result?.participants || []) as Participant[])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Participants could not be loaded.')
    } finally {
      setBusy('')
    }
  }, [call])

  const run = async (key: string, action: string, payload: Record<string, unknown>, success: string) => {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      await call(action, payload)
      setNotice(success)
      if (selectedRoom && (action === 'remove_participant' || action === 'mute_track')) {
        await loadParticipants(selectedRoom)
      }
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The LiveKit operation failed.')
    } finally {
      setBusy('')
    }
  }

  useEffect(() => { void refresh() }, [refresh])

  return <section className="lkcc">
    <header className="lkcc-header">
      <div><div className="lkcc-eyebrow">REAL-TIME INFRASTRUCTURE · SUPER ADMIN ONLY</div><h2>LiveKit Control Centre</h2><p>Operate Tikora's LiveKit rooms, participants, media ingress and egress from Admin Centre.</p></div>
      <div className={'lkcc-connection ' + (connection?.connected ? 'good' : 'warning')}><span />{connection?.connected ? 'Connected' : connection?.configured ? 'Connection failed' : 'Credentials required'}</div>
    </header>
    {(error || notice) && <div className={'lkcc-alert ' + (error ? 'error' : 'success')} role={error ? 'alert' : 'status'}>{error || notice}</div>}
    <div className="lkcc-toolbar"><div><strong>LiveKit server</strong><small>Credential values stay in Supabase Edge Function secrets. No API secret is sent to this browser.</small></div><button type="button" onClick={() => void refresh()} disabled={loading || Boolean(busy)}>↻ Refresh</button></div>
    {!connection?.configured && <div className="lkcc-callout"><strong>Connect LiveKit securely</strong><p>Add these values in Supabase Dashboard → Project Settings → Edge Functions → Secrets. They are server-side only.</p><code>LIVEKIT_URL</code><code>LIVEKIT_API_KEY</code><code>LIVEKIT_API_SECRET</code><p>Use the same LiveKit project credentials already required by Tikora's LIVE token and participant functions, then refresh this panel.</p><a href="https://supabase.com/dashboard/project/wqakxkumflxptmhwktoz/settings/functions" target="_blank" rel="noreferrer">Open Edge Function secrets ↗</a></div>}
    <div className="lkcc-stats">
      <article><span>Active rooms</span><strong>{rooms.length}</strong></article>
      <article><span>Participants in loaded rooms</span><strong>{rooms.reduce((sum, room) => sum + (room.numParticipants || 0), 0)}</strong></article>
      <article><span>Active Egress</span><strong>{egresses.length}</strong></article>
      <article><span>Ingress endpoints</span><strong>{ingresses.length}</strong></article>
    </div>
    <div className="lkcc-grid">
      <section className="lkcc-panel">
        <div className="lkcc-panel-heading"><div><h3>Rooms</h3><p>Inspect active LiveKit rooms and connected participants.</p></div><span>{rooms.length} returned</span></div>
        {loading && <p className="lkcc-muted">Loading LiveKit rooms…</p>}
        <div className="lkcc-list">{rooms.map(room => <article key={room.sid || room.name} className="lkcc-row">
          <div><strong>{room.name}</strong><small>{room.sid || 'Room SID unavailable'} · Created {date(room.creationTime)}</small><small>{room.numParticipants || 0} participants</small></div>
          <div className="lkcc-actions"><button type="button" disabled={Boolean(busy)} onClick={() => void loadParticipants(room.name)}>Inspect</button><button type="button" className="danger" disabled={Boolean(busy)} onClick={() => { if (window.confirm('End room ' + room.name + '? All connected participants will be disconnected.')) void run(room.name, 'end_room', { roomName: room.name }, 'LiveKit room ended.') }}>End room</button></div>
        </article>)}{!loading && !rooms.length && <p className="lkcc-muted">No active rooms were returned by LiveKit.</p>}</div>
      </section>
      <section className="lkcc-panel">
        <div className="lkcc-panel-heading"><div><h3>Participants</h3><p>{selectedRoom ? 'Room: ' + selectedRoom : 'Choose Inspect on a room to load its participants.'}</p></div>{selectedRoom && <button type="button" onClick={() => void loadParticipants(selectedRoom)} disabled={Boolean(busy)}>Reload</button>}</div>
        <div className="lkcc-list">{participants.map(person => <article className="lkcc-participant" key={person.identity}>
          <div><strong>{person.name || person.identity}</strong><small>{person.identity} · {person.state || 'connected'}</small></div>
          <button type="button" className="danger" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Remove ' + person.identity + ' from ' + selectedRoom + '?')) void run(person.identity, 'remove_participant', { roomName: selectedRoom, identity: person.identity }, 'Participant removed from the room.') }}>Remove</button>
          {(person.tracks || []).map(track => <div className="lkcc-track" key={track.sid || track.name}><span>{track.type || track.source || 'Track'} · {track.sid || 'No track SID'} · {track.muted ? 'Muted' : 'Live'}</span>{track.sid && <button type="button" disabled={Boolean(busy)} onClick={() => void run(track.sid || '', 'mute_track', { roomName: selectedRoom, identity: person.identity, trackSid: track.sid, muted: track.muted !== true }, track.muted ? 'Published track unmuted.' : 'Published track muted.')}>{track.muted ? 'Unmute' : 'Mute'}</button>}</div>)}
        </article>)}{selectedRoom && !participants.length && !busy && <p className="lkcc-muted">No participants are currently connected.</p>}</div>
      </section>
    </div>
    <div className="lkcc-grid">
      <section className="lkcc-panel"><div className="lkcc-panel-heading"><div><h3>Egress & recordings</h3><p>Inspect room recording/streaming jobs and stop active jobs.</p></div><span>{egresses.length} returned</span></div>
        <div className="lkcc-list">{egresses.map(job => <article className="lkcc-row" key={job.egressId}><div><strong>{job.roomName || 'Room egress'}</strong><small>{job.egressId} · {job.status || 'Unknown'} · {date(job.startedAt)}</small>{job.error && <small className="lkcc-error-text">{job.error}</small>}</div>{!['EGRESS_COMPLETE','EGRESS_FAILED','EGRESS_ABORTED'].includes(job.status || '') && <button type="button" className="danger" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Stop Egress job ' + job.egressId + '?')) void run(job.egressId, 'stop_egress', { egressId: job.egressId }, 'Egress job stopped.') }}>Stop</button>}</article>)}{!egresses.length && <p className="lkcc-muted">No Egress jobs were returned.</p>}</div>
      </section>
      <section className="lkcc-panel"><div className="lkcc-panel-heading"><div><h3>Ingress</h3><p>Inspect configured RTMP / WHIP input endpoints and remove unused endpoints.</p></div><span>{ingresses.length} returned</span></div>
        <div className="lkcc-list">{ingresses.map(input => <article className="lkcc-row" key={input.ingressId}><div><strong>{input.name || input.roomName || 'Ingress endpoint'}</strong><small>{input.ingressId} · {input.state?.status || 'Unknown'}</small><small>{input.participantIdentity || 'No participant identity'}</small></div><button type="button" className="danger" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Delete ingress endpoint ' + input.ingressId + '?')) void run(input.ingressId, 'delete_ingress', { ingressId: input.ingressId }, 'Ingress endpoint deleted.') }}>Delete</button></article>)}{!ingresses.length && <p className="lkcc-muted">No ingress endpoints were returned.</p>}</div>
      </section>
    </div>
    <div className="lkcc-callout"><strong>LiveKit platform settings and identity services</strong><p>This panel controls LiveKit's server-side room and media APIs. LiveKit does not provide Tikora's sign-in providers, user directory, SMTP/email templates, database or object storage; those remain in the separate Supabase Control Centre. LiveKit Cloud project settings, API-key lifecycle, webhooks, project members, agent deployment and session observability use the separate LiveKit Cloud API and a user-authenticated session token plus project ID. That session expires periodically and is not the same as LIVEKIT_API_KEY or LIVEKIT_API_SECRET. Organization billing and plan changes remain owner-level Cloud dashboard actions.</p><a href="https://cloud.livekit.io/" target="_blank" rel="noreferrer">Open LiveKit Cloud dashboard ↗</a></div>
  </section>
}
