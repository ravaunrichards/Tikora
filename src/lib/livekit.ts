import { Room, VideoPresets, type LocalTrackPublication } from 'livekit-client'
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

/**
 * Start the tracks a publisher needs for the selected LIVE format.
 * Screen capture is deliberately separate so getDisplayMedia() can be called
 * directly from the creator's explicit Share gameplay action.
 */
export async function enableTikoraPublisherMedia(
  room: Room,
  mode: TikoraLiveMode,
  quality: TikoraVideoQuality = 'Auto',
): Promise<void> {
  await room.localParticipant.setMicrophoneEnabled(true)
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
