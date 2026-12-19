import { Room, VideoPresets, type LocalTrackPublication } from 'livekit-client'
import { Track } from 'livekit-client'
import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

export type LiveJoinOptions = {
  roomName: string
  canPublish?: boolean
}

export function normalizeTikoraLiveKitUrl(value: string): string {
  let endpoint: URL
  try {
    endpoint = new URL(value.trim())
  } catch {
    throw new Error('Tikora received an invalid LiveKit server URL. Check LIVEKIT_URL in Supabase Edge Function secrets.')
  }
  if (endpoint.protocol === 'https:') endpoint.protocol = 'wss:'
  else if (endpoint.protocol === 'http:') endpoint.protocol = 'ws:'
  if (endpoint.protocol !== 'wss:' && endpoint.protocol !== 'ws:') {
    throw new Error('LIVEKIT_URL must use wss:// (or ws:// for local development).')
  }
  return endpoint.toString().replace(/\/$/, '')
}

export async function connectToTikoraRoom({ roomName, canPublish = false }: LiveJoinOptions): Promise<Room> {
  if (!supabase) {
    throw new Error('Tikora Supabase connection is unavailable. LIVE cannot start until the production Supabase connection is configured.')
  }
  const { data, error } = await supabase.functions.invoke('livekit-token', {
    body: { roomName, canPublish },
  })
  if (error) {
    const response = (error as Error & { context?: Response }).context
    if (response && typeof response.clone === 'function') {
      const payload = await response.clone().json().catch(() => null) as { error?: string } | null
      if (payload?.error) throw new Error(payload.error)
    }
    throw new Error(error.message)
  }
  if (!data?.token || !data?.url) {
    throw new Error('Tikora could not obtain a LiveKit room token. Check the livekit-token Edge Function.')
  }
  const room = new Room({ adaptiveStream: true, dynacast: true })
  try {
    await room.connect(normalizeTikoraLiveKitUrl(data.url), data.token)
    return room
  } catch (error) {
    await room.disconnect().catch(() => undefined)
    const message = error instanceof Error ? error.message : 'Unknown LiveKit connection error.'
    if (/invalid api key|unauthorized|401/i.test(message)) {
      throw new Error('LiveKit rejected its API credentials. Confirm LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET all belong to the same LiveKit Cloud project in Supabase Edge Function Secrets.')
    }
    throw new Error('Tikora could not connect to the LiveKit room: ' + message)
  }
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
): Promise<boolean> {
  const microphoneOptions = {
    noiseSuppression: audioProcessing.noiseSuppression ?? true,
    echoCancellation: audioProcessing.echoCancellation ?? true,
    autoGainControl: audioProcessing.autoGainControl ?? true,
  }
  // Microphone denial must not cancel a camera or gameplay LIVE.
  if (mode === 'camera') {
    try {
      if (quality === 'Standard') await room.localParticipant.setCameraEnabled(true, { resolution: VideoPresets.h720.resolution })
      else if (quality === 'High') await room.localParticipant.setCameraEnabled(true, { resolution: VideoPresets.h1080.resolution })
      else await room.localParticipant.setCameraEnabled(true)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Camera access failed.'
      if (/notallowederror|permission|denied/i.test(message)) {
        throw new Error('Tikora needs camera permission to start a video LIVE. Allow camera access in your browser or device settings, then try again.')
      }
      throw new Error('Tikora could not start your camera: ' + message)
    }
  }
  try {
    await room.localParticipant.setMicrophoneEnabled(true, microphoneOptions)
    return true
  } catch (error) {
    if (mode === 'audio_only') {
      const message = error instanceof Error ? error.message : 'Microphone access failed.'
      if (/notallowederror|permission|denied/i.test(message)) {
        throw new Error('Tikora needs microphone permission to start an audio-only LIVE. Allow microphone access in your browser or device settings, then try again.')
      }
      throw new Error('Tikora could not start your microphone: ' + message)
    }
    // Continue video/gameplay LIVE without audio and reflect the real mic state.
    return false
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

export type TikoraLiveVideoEffectOptions = {
  effectName?: string
  overlayText?: string
  overlayColor?: string
  overlayStyle?: 'Bold' | 'Outline' | 'Italic'
  stickers?: string[]
}

export type TikoraLiveVideoEffects = {
  update: (options: TikoraLiveVideoEffectOptions) => void
  stop: () => Promise<void>
}

/**
 * Composite creator effects into the actual camera MediaStreamTrack before
 * publishing it to LiveKit. The original camera track is retained and
 * restored when the effect pipeline is stopped.
 */
export async function startTikoraLiveVideoEffects(
  room: Room,
  initialOptions: TikoraLiveVideoEffectOptions = {},
): Promise<TikoraLiveVideoEffects> {
  const participant = room.localParticipant
  const cameraPublication = [...participant.videoTrackPublications.values()]
    .find((publication) => publication.source === Track.Source.Camera && publication.track)
  const originalTrack = cameraPublication?.track
  if (!originalTrack) throw new Error('Enable your camera before applying LIVE effects.')

  const sourceTrack = originalTrack.mediaStreamTrack
  if (!sourceTrack || sourceTrack.readyState !== 'live') {
    throw new Error('The camera track is not available for LIVE effects.')
  }
  if (typeof document === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    throw new Error('Outgoing LIVE effects are not supported by this browser or device.')
  }

  const settings = sourceTrack.getSettings()
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(640, settings.width ?? 1280)
  canvas.height = Math.max(360, settings.height ?? 720)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not initialize the LIVE effects renderer.')

  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = new MediaStream([sourceTrack])
  await video.play()

  let options = { ...initialOptions }
  let animationFrame = 0
  const render = () => {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      const width = canvas.width
      const height = canvas.height
      context.clearRect(0, 0, width, height)
      context.save()
      context.filter = liveVideoFilter(options.effectName ?? '')
      context.drawImage(video, 0, 0, width, height)
      context.restore()

      const stickers = (options.stickers ?? []).filter(Boolean).slice(0, 8)
      if (stickers.length) {
        context.save()
        context.font = '48px sans-serif'
        context.textAlign = 'right'
        stickers.forEach((sticker, index) => context.fillText(sticker, width - 28, 64 + index * 58))
        context.restore()
      }

      const text = (options.overlayText ?? '').trim().slice(0, 80)
      if (text) {
        context.save()
        const style = options.overlayStyle ?? 'Bold'
        context.font = `${style === 'Italic' ? 'italic ' : ''}bold 42px sans-serif`
        context.textAlign = 'center'
        context.textBaseline = 'bottom'
        context.lineWidth = 5
        context.strokeStyle = 'rgba(0,0,0,.72)'
        context.fillStyle = options.overlayColor ?? '#ffffff'
        context.strokeText(text, width / 2, height - 34, width - 48)
        if (style !== 'Outline') context.fillText(text, width / 2, height - 34, width - 48)
        context.restore()
      }
    }
    animationFrame = requestAnimationFrame(render)
  }
  render()

  const canvasStream = canvas.captureStream(30)
  const processedTrack = canvasStream.getVideoTracks()[0]
  if (!processedTrack) {
    video.pause()
    video.srcObject = null
    cancelAnimationFrame(animationFrame)
    throw new Error('The LIVE effects renderer did not create a video track.')
  }

  let originalUnpublished = false
  try {
    await participant.unpublishTrack(originalTrack, false)
    originalUnpublished = true
    await participant.publishTrack(processedTrack, { source: Track.Source.Camera, name: 'Tikora LIVE effects' })
  } catch (error) {
    cancelAnimationFrame(animationFrame)
    video.pause()
    video.srcObject = null
    canvasStream.getTracks().forEach((track) => track.stop())
    if (originalUnpublished) {
      await participant.publishTrack(originalTrack).catch(() => undefined)
    }
    throw error
  }

  let stopped = false
  return {
    update(nextOptions) {
      if (!stopped) options = { ...nextOptions }
    },
    async stop() {
      if (stopped) return
      stopped = true
      cancelAnimationFrame(animationFrame)
      video.pause()
      video.srcObject = null
      const published = [...participant.videoTrackPublications.values()]
        .find((publication) => publication.track?.mediaStreamTrack === processedTrack)?.track
      if (published) await participant.unpublishTrack(published, false)
      canvasStream.getTracks().forEach((track) => track.stop())
      if (sourceTrack.readyState === 'live') {
        await participant.publishTrack(originalTrack).catch(() => undefined)
      }
    },
  }
}

function liveVideoFilter(effectName: string): string {
  const filters: Record<string, string> = {
    'Vintage Glow': 'sepia(.35) contrast(1.08) saturate(1.18)',
    'Soft Focus': 'blur(.35px) brightness(1.08) saturate(1.12)',
    'Black & White': 'grayscale(1)',
    'Warm Sunset': 'sepia(.22) saturate(1.35) hue-rotate(-8deg)',
    'Cool Tone': 'saturate(.9) hue-rotate(12deg)',
    'High Contrast': 'contrast(1.35) saturate(1.15)',
    'Dreamy': 'brightness(1.12) saturate(1.2)',
    'Neon': 'contrast(1.25) saturate(1.8) hue-rotate(18deg)',
    'Comic Book': 'contrast(1.55) saturate(1.5)',
    'Surveillance': 'grayscale(1) contrast(1.2)',
  }
  return filters[effectName] ?? 'none'
}

