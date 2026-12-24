import { useEffect, useState } from 'react'
import { RoomEvent, type Room, type RemoteParticipant } from 'livekit-client'
import { getTikoraLiveParticipantUserId } from './lib/livekit'

type ModerationAction = 'remove-viewer' | 'ban-viewer'
type ViewerEntry = { id: string; name: string }

type Props = {
  room: Room
  onModerate: (viewerId: string, action: ModerationAction) => Promise<void>
}

const userIdPattern = /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i

function asViewer(participant: RemoteParticipant): ViewerEntry | null {
  const userId = getTikoraLiveParticipantUserId(participant)
  if (!userIdPattern.test(userId)) return null
  try {
    const metadata = JSON.parse(participant.metadata || '{}') as { role?: string }
    if (metadata.role !== 'viewer') return null
  } catch {
    return null
  }
  return {
    id: userId,
    name: participant.name?.trim() || 'LIVE viewer',
  }
}

export default function LiveViewerModerationPanel({ room, onModerate }: Props) {
  const [viewers, setViewers] = useState<ViewerEntry[]>([])
  const [busyViewerId, setBusyViewerId] = useState('')

  useEffect(() => {
    let disposed = false
    const sync = () => {
      if (disposed) return
      const viewersByUserId = new Map<string, ViewerEntry>()
      for (const participant of room.remoteParticipants.values()) {
        const viewer = asViewer(participant)
        if (viewer && !viewersByUserId.has(viewer.id)) viewersByUserId.set(viewer.id, viewer)
      }
      const next = [...viewersByUserId.values()].sort((a, b) => a.name.localeCompare(b.name))
      setViewers(next)
    }
    room.on(RoomEvent.ParticipantConnected, sync)
    room.on(RoomEvent.ParticipantDisconnected, sync)
    sync()
    return () => {
      disposed = true
      room.off(RoomEvent.ParticipantConnected, sync)
      room.off(RoomEvent.ParticipantDisconnected, sync)
    }
  }, [room])

  async function moderate(viewer: ViewerEntry, action: ModerationAction) {
    if (busyViewerId) return
    setBusyViewerId(viewer.id)
    try {
      await onModerate(viewer.id, action)
    } finally {
      setBusyViewerId('')
    }
  }

  return (
    <details className="live-viewer-moderation">
      <summary>Viewer management <span>{viewers.length} connected</span></summary>
      <div className="live-viewer-moderation-list">
        {viewers.length === 0
          ? <p className="live-viewer-moderation-empty">No connected viewers are available to moderate.</p>
          : viewers.map((viewer) => (
            <div className="live-viewer-moderation-row" key={viewer.id}>
              <div className="live-viewer-moderation-identity">
                <strong>{viewer.name}</strong>
                <small>{viewer.id.slice(0, 8)}…</small>
              </div>
              <button
                type="button"
                disabled={Boolean(busyViewerId)}
                onClick={() => void moderate(viewer, 'remove-viewer')}
                aria-label={'Remove ' + viewer.name + ' from LIVE'}
              >
                {busyViewerId === viewer.id ? 'Working…' : 'Remove'}
              </button>
              <button
                type="button"
                className="danger"
                disabled={Boolean(busyViewerId)}
                onClick={() => void moderate(viewer, 'ban-viewer')}
                aria-label={'Ban ' + viewer.name + ' from this LIVE'}
              >
                Ban
              </button>
            </div>
          ))}
      </div>
      <p className="live-viewer-moderation-note">Remove disconnects this session. Ban blocks this viewer from rejoining this LIVE room.</p>
    </details>
  )
}
