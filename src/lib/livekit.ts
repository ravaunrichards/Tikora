import { Room, VideoPresets, type LocalTrackPublication } from 'livekit-client'
import { Track } from 'livekit-client'
import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

export type LiveJoinOptions = {
  roomName: string
  canPublish?: boolean
}

export async function connectToTikoraRoom({ roomName, canPublish = false }: LiveJoinOptions): Promise<Room> {
  if (!supabase) {
    throw new Error('Connect Supabase in .env.local before joining a realtime room.')
  }

  const { data, error } = await supabase.functions.invoke('livekit-token', {
    body: { roomName, canPublish },
  })

  if (error) throw new Error(error.message)
  if (!data?.token || !data?.url) {
    throw new Error('The livekit-token function did not return a room token and server URL.')
  }

  const room = new Room({
    adaptiveStream: true,
    dynacast: true,
  })

  await room.connect(data.url, data.token)
  return room
}

export type TikoraLiveMode = 'camera' | 'audio_only' | 'mobile_gaming'
export type TikoraVideoQuality = 'Auto' | 'Standard' | 'High'

export type TikoraAudioProcessingOptions = {
  /** Enable the browser/OS built-in microphone noise suppressor. */
  noiseSuppression?: boolean
  /** Reduce speaker-to-microphone echo during a LIVE broadcast. */
  echoCancellation?: boolean
  /** Normalize quiet microphone input where supported by the browser. */
  autoGainControl?: boolean
}

/**
 * Start the tracks a publisher needs for the selected LIVE format.
 * Screen capture is deliberately separate so getDisplayMedia() can be called
 * directly from the creator's explicit Share gameplay action.
 */
export async function enableTikoraPublisherMedia(
  room: Room,
  mode: TikoraLiveMode,
  quality: TikoraVideoQuality = 'Auto',
  audioProcessing: TikoraAudioProcessingOptions = {},
): Promise<void> {
  // Ask the browser/OS capture stack to process the microphone before it is
  // published. Unsupported constraints are ignored by the capture provider.
  // Noise suppression is on by default; callers can explicitly disable it.
  await room.localParticipant.setMicrophoneEnabled(true, {
    noiseSuppression: audioProcessing.noiseSuppression ?? true,
    echoCancellation: audioProcessing.echoCancellation ?? true,
    autoGainControl: audioProcessing.autoGainControl ?? true,
  })
  if (mode === 'camera') {
    if (quality === 'Standard') {
      await room.localParticipant.setCameraEnabled(true, { resolution: VideoPresets.h720.resolution })
    } else if (quality === 'High') {
      await room.localParticipant.setCameraEnabled(true, { resolution: VideoPresets.h1080.resolution })
    } else {
      await room.localParticipant.setCameraEnabled(true)
    }
  }
}

/**
 * Start a user-approved gameplay/screen broadcast. This must be called from
 * a direct user interaction because browsers require a fresh screen-capture
 * permission gesture for every session.
 */
export async function startTikoraScreenShare(
  room: Room,
  onStopped?: () => void,
): Promise<LocalTrackPublication | undefined> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      throw new Error('Native Android gameplay capture is not enabled in this Tikora build. Android MediaProjection-to-LiveKit support is required; use Tikora in a supported desktop browser for gameplay streaming meanwhile.')
    }
    throw new Error('Screen sharing is not supported in this browser. Open Tikora over HTTPS in a browser that supports screen capture.')
  }

  const publication = await room.localParticipant.setScreenShareEnabled(true, {
    audio: true,
    systemAudio: 'include',
    contentHint: 'motion',
  })

  const mediaTrack = publication?.track?.mediaStreamTrack
  if (mediaTrack && onStopped) {
    mediaTrack.addEventListener('ended', onStopped, { once: true })
  }

  return publication
}

/** Stop the current screen and optional system-audio capture tracks. */
export async function stopTikoraScreenShare(room: Room): Promise<void> {
  await room.localParticipant.setScreenShareEnabled(false)
}

/**
 * Switch the active camera publisher to the next available video input.
 * The browser/OS remains responsible for camera permission and device access.
 */
export async function flipTikoraCamera(room: Room): Promise<string> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    throw new Error('Camera switching is not supported in this browser.')
  }

  const cameras = (await navigator.mediaDevices.enumerateDevices())
    .filter((device) => device.kind === 'videoinput')
  if (cameras.length < 2) {
    throw new Error('A second camera is not available on this device.')
  }

  const cameraPublication = [...room.localParticipant.videoTrackPublications.values()]
    .find((publication) => publication.source === Track.Source.Camera && publication.track)
  const currentDeviceId = cameraPublication?.track?.mediaStreamTrack.getSettings().deviceId
  const currentIndex = cameras.findIndex((camera) => camera.deviceId === currentDeviceId)
  const nextCamera = cameras[(currentIndex + 1 + cameras.length) % cameras.length]
  await room.switchActiveDevice('videoinput', nextCamera.deviceId)
  return nextCamera.label
}

/**
 * Request landscape orientation from a direct user action. This is a best-
 * effort browser capability and is not a substitute for native Android policy.
 */
export async function setTikoraLandscapeMode(enabled: boolean): Promise<boolean> {
  if (typeof screen === 'undefined' || !screen.orientation) {
    throw new Error('Screen orientation controls are not supported on this device.')
  }

  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (value: 'landscape') => Promise<void>
    unlock?: () => void
  }

  if (enabled) {
    if (typeof orientation.lock !== 'function') {
      throw new Error('Landscape locking is not supported by this browser or app.')
    }
    await orientation.lock('landscape')
    return true
  }

  orientation.unlock?.()
  return false
}
