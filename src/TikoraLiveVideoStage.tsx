import { useEffect, useRef, useState } from 'react'
import { RoomEvent, Track, type Room } from 'livekit-client'
import { findTikoraLiveRemoteParticipant, findTikoraLiveRemoteParticipantBySource } from './lib/livekit'

type StageParticipant = {
  id: string
  name: string
  initials: string
  role: string
  color: string
  team?: 'a' | 'b'
}

type Props = {
  room: Room | null
  participants: StageParticipant[]
  localIdentity: string
  mode: string
  gameWaveLayoutPreset?: string
  arrangement: string
  layout: string
  multiGuestEnabled: boolean
  seatCapacity: number
  audioOnlyGuestLayout: 'Round Seat' | 'Grid Seat'
  guestStageExpanded: boolean
  onToggleGuestStageExpanded: () => void
  isHost: boolean
  isCoHost: boolean
  battleActive?: boolean
  battleType?: 'individual' | 'team'
  onInviteGuest: () => void
}

function findVideoTrack(room: Room, identity: string, local: boolean, mode: string): Track | null {
  const localScreenShare = local && mode === 'Mobile gaming'
    ? [...room.localParticipant.videoTrackPublications.values()].find((publication) =>
        !publication.isMuted && publication.source === Track.Source.ScreenShare && publication.track?.kind === Track.Kind.Video,
      )
    : null
  const companion = local && mode === 'Mobile gaming' && !localScreenShare
    ? findTikoraLiveRemoteParticipant(room, identity)
    : null
  const companionScreenShare = companion
    ? [...companion.videoTrackPublications.values()].find((publication) =>
        !publication.isMuted && publication.source === Track.Source.ScreenShare && publication.track?.kind === Track.Kind.Video,
      )
    : null
  // Native Android publishes gameplay from a second LiveKit connection. The
  // host's local stage must resolve that companion screen track as well.
  const participant = local
    ? (companionScreenShare?.track ? companion : room.localParticipant)
    : findTikoraLiveRemoteParticipant(room, identity)
  if (!participant) return null
  const publications = [...participant.videoTrackPublications.values()].filter((publication) => !publication.isMuted)
  const screenShare = publications.find((item) => item.source === Track.Source.ScreenShare && item.track?.kind === Track.Kind.Video)
  const preferredSource = mode === 'Mobile gaming' ? Track.Source.ScreenShare : Track.Source.Camera
  const preferred = publications.find((item) => item.source === preferredSource && item.track?.kind === Track.Kind.Video)
  const fallback = publications.find((item) => item.track?.kind === Track.Kind.Video)
  return (screenShare?.track ?? preferred?.track ?? fallback?.track ?? null) as Track | null
}

function findCameraTrack(room: Room, identity: string, local: boolean): Track | null {
  const participant = local
    ? room.localParticipant
    : findTikoraLiveRemoteParticipantBySource(room, identity, Track.Source.Camera)
  if (!participant) return null
  const publication = [...participant.videoTrackPublications.values()].find((item) =>
    !item.isMuted && item.source === Track.Source.Camera && item.track?.kind === Track.Kind.Video,
  )
  return (publication?.track ?? null) as Track | null
}

function VideoTile({ room, participant, local, mode, gameWaveLayoutPreset }: {
  room: Room | null
  participant: StageParticipant
  local: boolean
  mode: string
  gameWaveLayoutPreset: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const [track, setTrack] = useState<Track | null>(null)
  const [cameraTrack, setCameraTrack] = useState<Track | null>(null)
  const [playing, setPlaying] = useState(false)
  const [isParticipantConnected, setIsParticipantConnected] = useState(() =>
    Boolean(room && (local || findTikoraLiveRemoteParticipant(room, participant.id)))
  )

  useEffect(() => {
    if (!room) {
      setTrack(null)
      setCameraTrack(null)
      setPlaying(false)
      setIsParticipantConnected(false)
      return
    }
    let disposed = false
    const sync = () => {
      if (disposed) return
      const participantConnected = Boolean(local || findTikoraLiveRemoteParticipant(room, participant.id))
      setIsParticipantConnected(participantConnected)
      const next = findVideoTrack(room, participant.id, local, mode)
      const nextCamera = mode === 'Mobile gaming' && gameWaveLayoutPreset !== 'Immersive'
        ? findCameraTrack(room, participant.id, local)
        : null
      setTrack((current) => current === next ? current : next)
      setCameraTrack((current) => {
        const candidate = nextCamera && nextCamera !== next ? nextCamera : null
        return current === candidate ? current : candidate
      })
      if (!next) setPlaying(false)
    }
    const onTrackChanged = () => sync()
    room.on(RoomEvent.TrackSubscribed, onTrackChanged)
    room.on(RoomEvent.TrackUnsubscribed, onTrackChanged)
    room.on(RoomEvent.TrackMuted, onTrackChanged)
    room.on(RoomEvent.TrackUnmuted, onTrackChanged)
    room.on(RoomEvent.LocalTrackPublished, onTrackChanged)
    room.on(RoomEvent.LocalTrackUnpublished, onTrackChanged)
    room.on(RoomEvent.ParticipantConnected, onTrackChanged)
    room.on(RoomEvent.ParticipantDisconnected, onTrackChanged)
    sync()
    return () => {
      disposed = true
      room.off(RoomEvent.TrackSubscribed, onTrackChanged)
      room.off(RoomEvent.TrackUnsubscribed, onTrackChanged)
      room.off(RoomEvent.TrackMuted, onTrackChanged)
      room.off(RoomEvent.TrackUnmuted, onTrackChanged)
      room.off(RoomEvent.LocalTrackPublished, onTrackChanged)
      room.off(RoomEvent.LocalTrackUnpublished, onTrackChanged)
      room.off(RoomEvent.ParticipantConnected, onTrackChanged)
      room.off(RoomEvent.ParticipantDisconnected, onTrackChanged)
    }
  }, [room, participant.id, local, mode, gameWaveLayoutPreset])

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

  useEffect(() => {
    const video = cameraVideoRef.current
    if (!video || !cameraTrack) return
    video.autoplay = true
    video.playsInline = true
    video.muted = true
    video.setAttribute('playsinline', '')
    const attached = cameraTrack.attach(video)
    const play = () => { void video.play().catch(() => undefined) }
    const mediaTrack = cameraTrack.mediaStreamTrack
    video.addEventListener('loadedmetadata', play)
    video.addEventListener('canplay', play)
    mediaTrack.addEventListener('unmute', play)
    play()
    return () => {
      video.removeEventListener('loadedmetadata', play)
      video.removeEventListener('canplay', play)
      mediaTrack.removeEventListener('unmute', play)
      cameraTrack.detach(attached)
    }
  }, [cameraTrack])

  return (
    <article className={'tikora-live-video-tile' + (local ? ' is-local' : '')}>
      {track && <video ref={videoRef} className="tikora-live-video" autoPlay playsInline muted={local} />}
      {cameraTrack && (
        <div className={"tikora-live-camera-pip" + (gameWaveLayoutPreset === 'Broadcast' ? ' is-broadcast' : '') + (gameWaveLayoutPreset === 'Multiplayer' ? ' is-multiplayer' : '')}>
          <video ref={cameraVideoRef} autoPlay playsInline muted aria-label={`${participant.name} camera picture-in-picture`} />
          <span>CAMERA</span>
        </div>
      )}
      {(!track || !playing) && (
        <div className="tikora-live-video-placeholder" aria-live="polite">
          <span className="tikora-live-avatar" style={{ background: participant.color || 'linear-gradient(135deg,#4d5f93,#7b4d83)' }}>
            {participant.initials || participant.name.slice(0, 2).toUpperCase()}
          </span>
          <strong>{participant.name}</strong>
          <small>
            {!local && !isParticipantConnected
              ? participant.role === 'Guest' ? 'Guest reconnecting…' : 'Host reconnecting…'
              : track ? 'Connecting video…' : mode === 'Audio only' ? 'Microphone participant' : 'Waiting for video'}
          </small>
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

export default function TikoraLiveVideoStage({
  room, participants, localIdentity, mode, gameWaveLayoutPreset = 'Immersive', arrangement, layout,
  multiGuestEnabled, seatCapacity, audioOnlyGuestLayout, guestStageExpanded, onToggleGuestStageExpanded, isHost, isCoHost, battleActive = false, battleType = 'individual', onInviteGuest,
}: Props) {
  const resolvedLocalIdentity = room?.localParticipant.identity || localIdentity
  const localHostRole = isCoHost ? 'Co-host' : 'Host'
  const localHostParticipant: StageParticipant | null = (isHost || isCoHost) && resolvedLocalIdentity
    ? {
        id: resolvedLocalIdentity,
        name: 'You',
        initials: 'YO',
        role: localHostRole,
        color: 'linear-gradient(135deg,#fe5b85,#8d5cf6)',
        team: participants.find((participant) => participant.id === resolvedLocalIdentity)?.team ?? 'a',
      }
    : null
  // The host's own tile must not depend on the backend roster arriving first.
  // LiveKit owns the local identity and local camera publication; the roster is
  // only authoritative for remote co-hosts and guests.
  const remoteHosts = participants.filter((participant) =>
    participant.role !== 'Guest'
    && participant.id !== localIdentity
    && !(isHost && participant.role === 'Host')
  )
  const hostParticipants = [
    ...(localHostParticipant ? [localHostParticipant] : []),
    ...remoteHosts,
  ]
  const guests = participants.filter((participant) => participant.role === 'Guest' && participant.initials !== '+')
  const coHostSessionActive = isCoHost || hostParticipants.some((participant) => participant.role === 'Co-host')
  const showHostStage = !multiGuestEnabled || coHostSessionActive
  const guestSeatCapacity = Math.max(0, seatCapacity - (coHostSessionActive ? 1 : 0))
  const primaryHost = coHostSessionActive
    ? undefined
    : hostParticipants.find((participant) => participant.role === 'Host')
      ?? hostParticipants.find((participant) => participant.id === localIdentity)
  const orderedGuestStage = [
    ...(primaryHost ? [primaryHost] : []),
    ...guests,
  ].slice(0, guestSeatCapacity)
  const layoutClass = layout.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const resolvedArrangement = hostParticipants.length === 0 ? arrangement
    : battleActive && battleType === 'team' && hostParticipants.length === 4 ? 'Team 2v2'
      : hostParticipants.length >= 4 ? 'Squad'
        : hostParticipants.length === 3 ? 'Trio' : 'Duo'
  const arrangementClass = resolvedArrangement.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  return (
    <div className={"tikora-live-stage" + (mode === 'Audio only' ? " tikora-live-audio-stage" : "")} data-mode={mode}>
      {showHostStage && (
        <section
          className={'tikora-live-host-stage arrangement-' + arrangementClass + (hostParticipants.length === 1 ? ' is-single-host' : '')}
          data-arrangement={resolvedArrangement}
          aria-label="Host and co-host video stage"
        >
          {resolvedArrangement === 'Team 2v2' && hostParticipants.length === 4 ? (
            <div className="tikora-live-team-composition">
              {(['a','b'] as const).map((team) => {
                const teamHosts = hostParticipants.filter((participant) => participant.team === team)
                return (
                  <div className={'team-stage-column team-stage-' + team} key={team}>
                    <div className="team-stage-label">TEAM {team.toUpperCase()} <span>{teamHosts.length} / 2 HOSTS</span></div>
                    <div className="team-stage-hosts">
                      {teamHosts.map((participant) => (
                        <VideoTile
                          key={participant.id}
                          room={room}
                          participant={participant}
                          local={participant.id === resolvedLocalIdentity}
                          mode={mode}
                          gameWaveLayoutPreset={gameWaveLayoutPreset}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : hostParticipants.map((participant) => (
            <VideoTile
              key={participant.id}
              room={room}
              participant={participant}
              local={participant.id === resolvedLocalIdentity}
              mode={mode}
              gameWaveLayoutPreset={gameWaveLayoutPreset}
            />
          ))}
          {hostParticipants.length === 0 && (
            <div className="tikora-live-stage-empty" role="status">Waiting for the host video stream…</div>
          )}
        </section>
      )}
      {multiGuestEnabled && (
        <section
          className={'tikora-live-guest-stage layout-' + layoutClass + (mode === 'Audio only' && audioOnlyGuestLayout === 'Round Seat' ? ' is-audio-round-seats' : '')}
          data-layout={layout}
          data-audio-layout={mode === 'Audio only' ? audioOnlyGuestLayout : undefined}
          aria-label={layout + ' Multi-Guest participant stage'}
        >
          <div className="tikora-live-guest-heading">
            <strong>MULTI-GUEST · {layout.toUpperCase()}</strong>
            <span>{orderedGuestStage.length} / {guestSeatCapacity} seats</span>
            <button
              type="button"
              className="tikora-live-guest-expand"
              aria-label={guestStageExpanded ? 'Collapse guest layout and full LIVE workspace' : 'Expand guest layout and full LIVE workspace'}
              aria-expanded={guestStageExpanded}
              title={guestStageExpanded ? 'Collapse full LIVE workspace' : 'Expand full LIVE workspace'}
              onClick={onToggleGuestStageExpanded}
            >
              <span aria-hidden="true">{guestStageExpanded ? '⤡' : '⤢'}</span>
              <small>{guestStageExpanded ? 'Collapse' : 'Expand'}</small>
            </button>
          </div>
          <div className="tikora-live-guest-grid">
            {Array.from({ length: guestSeatCapacity }, (_, index) => {
              const participant = orderedGuestStage[index]
              if (!participant) {
                return (
                  <button
                    type="button"
                    className="stage-tile guest-seat-empty"
                    key={'empty-' + layout + '-' + index}
                    onClick={onInviteGuest}
                    disabled={!isHost}
                    aria-label={'Seat ' + (index + 1) + ' available'}
                  >
                    <span className="guest-seat-empty-plus">＋</span>
                    <strong>Seat {index + 1}</strong>
                    <small>{isHost ? 'Invite a guest' : 'Available seat'}</small>
                  </button>
                )
              }
              return (
                <VideoTile
                  key={participant.id}
                  room={room}
                  participant={participant}
                  local={participant.id === resolvedLocalIdentity}
                  mode={mode}
                  gameWaveLayoutPreset={gameWaveLayoutPreset}
                />
              )
            })}
          </div>
        </section>
      )}
      {!showHostStage && !multiGuestEnabled && (
        <div className="tikora-live-stage-empty" role="status">Waiting for participants to connect…</div>
      )}
    </div>
  )
}
