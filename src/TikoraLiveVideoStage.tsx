import { useEffect, useRef, useState } from 'react'
import { RoomEvent, Track, type Room } from 'livekit-client'

type StageParticipant = {
  id: string
  name: string
  initials: string
  role: string
  color: string
}

type Props = {
  room: Room | null
  participants: StageParticipant[]
  localIdentity: string
  mode: string
  arrangement: string
  layout: string
}

function findVideoTrack(room: Room, identity: string, local: boolean, mode: string): Track | null {
  const participant = local ? room.localParticipant : room.remoteParticipants.get(identity)
  if (!participant) return null
  const publications = [...participant.videoTrackPublications.values()]
  const screenShare = publications.find((item) => item.source === Track.Source.ScreenShare && item.track?.kind === Track.Kind.Video)
  const preferredSource = mode === 'Mobile gaming' ? Track.Source.ScreenShare : Track.Source.Camera
  const preferred = publications.find((item) => item.source === preferredSource && item.track?.kind === Track.Kind.Video)
  const fallback = publications.find((item) => item.track?.kind === Track.Kind.Video)
  return (screenShare?.track ?? preferred?.track ?? fallback?.track ?? null) as Track | null
}

function VideoTile({ room, participant, local, mode }: {
  room: Room | null
  participant: StageParticipant
  local: boolean
  mode: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [track, setTrack] = useState<Track | null>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!room) {
      setTrack(null)
      setPlaying(false)
      return
    }
    let disposed = false
    const sync = () => {
      if (disposed) return
      const next = findVideoTrack(room, participant.id, local, mode)
      setTrack((current) => current === next ? current : next)
      if (!next) setPlaying(false)
    }
    const onTrackChanged = () => sync()
    room.on(RoomEvent.TrackSubscribed, onTrackChanged)
    room.on(RoomEvent.TrackUnsubscribed, onTrackChanged)
    room.on(RoomEvent.LocalTrackPublished, onTrackChanged)
    room.on(RoomEvent.LocalTrackUnpublished, onTrackChanged)
    room.on(RoomEvent.ParticipantConnected, onTrackChanged)
    room.on(RoomEvent.ParticipantDisconnected, onTrackChanged)
    sync()
    return () => {
      disposed = true
      room.off(RoomEvent.TrackSubscribed, onTrackChanged)
      room.off(RoomEvent.TrackUnsubscribed, onTrackChanged)
      room.off(RoomEvent.LocalTrackPublished, onTrackChanged)
      room.off(RoomEvent.LocalTrackUnpublished, onTrackChanged)
      room.off(RoomEvent.ParticipantConnected, onTrackChanged)
      room.off(RoomEvent.ParticipantDisconnected, onTrackChanged)
    }
  }, [room, participant.id, local, mode])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !track) {
      setPlaying(false)
      return
    }
    let disposed = false
    const play = () => {
      if (disposed) return
      void video.play().then(() => {
        if (!disposed) setPlaying(true)
      }).catch(() => {
        if (!disposed) setPlaying(false)
      })
    }
    video.autoplay = true
    video.playsInline = true
    video.muted = local
    video.setAttribute('playsinline', '')
    video.setAttribute('webkit-playsinline', 'true')
    const attached = track.attach(video)
    const onReady = () => play()
    const mediaTrack = track.mediaStreamTrack
    video.addEventListener('loadedmetadata', onReady)
    video.addEventListener('canplay', onReady)
    mediaTrack.addEventListener('unmute', onReady)
    play()
    return () => {
      disposed = true
      video.removeEventListener('loadedmetadata', onReady)
      video.removeEventListener('canplay', onReady)
      mediaTrack.removeEventListener('unmute', onReady)
      track.detach(attached)
      setPlaying(false)
    }
  }, [track, local])

  return (
    <article className={'tikora-live-video-tile' + (local ? ' is-local' : '')}>
      {track && <video ref={videoRef} className="tikora-live-video" autoPlay playsInline muted={local} />}
      {(!track || !playing) && (
        <div className="tikora-live-video-placeholder" aria-live="polite">
          <span className="tikora-live-avatar" style={{ background: participant.color || 'linear-gradient(135deg,#4d5f93,#7b4d83)' }}>
            {participant.initials || participant.name.slice(0, 2).toUpperCase()}
          </span>
          <strong>{participant.name}</strong>
          <small>{track ? 'Connecting video…' : mode === 'Audio only' ? 'Microphone participant' : 'Waiting for video'}</small>
        </div>
      )}
      <div className="tikora-live-video-label">
        <span>{participant.role.toUpperCase()}</span>
        <strong>{participant.name}</strong>
        {local && <small>YOU</small>}
      </div>
    </article>
  )
}

export default function TikoraLiveVideoStage({ room, participants, localIdentity, mode, arrangement, layout }: Props) {
  const layoutClass = layout.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const arrangementClass = arrangement.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const visibleParticipants = participants.filter((participant) => participant.id)
  const stageParticipants = visibleParticipants.length
    ? visibleParticipants
    : [{ id: localIdentity || 'local', name: 'You', initials: 'YO', role: 'Host', color: '' }]

  if (mode === 'Audio only') {
    return (
      <section className="tikora-live-stage tikora-live-audio-stage" aria-label="Live audio participants">
        {stageParticipants.map((participant) => (
          <div className="tikora-live-audio-seat" key={participant.id}>
            <span className="tikora-live-avatar" style={{ background: participant.color || 'linear-gradient(135deg,#4d5f93,#7b4d83)' }}>
              {participant.initials || participant.name.slice(0, 2).toUpperCase()}
            </span>
            <strong>{participant.name}</strong>
            <small>{participant.role}</small>
          </div>
        ))}
      </section>
    )
  }

  return (
    <section
      className={'tikora-live-stage layout-' + layoutClass + ' arrangement-' + arrangementClass + (participants.some((participant) => participant.role === 'Co-host') ? ' has-cohosts' : '')}
      aria-label="Live video participants"
      data-layout={layout}
      data-arrangement={arrangement}
    >
      {stageParticipants.map((participant) => (
        <VideoTile
          key={participant.id}
          room={room}
          participant={participant}
          local={participant.id === localIdentity}
          mode={mode}
        />
      ))}
    </section>
  )
}
