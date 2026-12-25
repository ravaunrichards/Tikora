import { Room, RoomEvent, VideoPresets, type LocalTrackPublication } from 'livekit-client'
import { Track } from 'livekit-client'
import { recordTikoraLiveDiagnostic, type TikoraLiveDiagnosticContext } from './system-diagnostics'
import { supabase } from './supabase'
import { tikoraApi } from './api'
import { isNativeGameWaveCaptureAvailable, startNativeGameWaveCapture, stopNativeGameWaveCapture } from './gamewave-native'

export type LiveJoinOptions = {
  roomName: string
  canPublish?: boolean
  diagnostics?: TikoraLiveDiagnosticContext
}

const tikoraParticipantUserIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Return the stable Supabase account UUID for a LIVE participant.
 * New broadcast tokens carry it in metadata; the identity fallback preserves
 * compatibility with rooms created before session-scoped identities shipped.
 */
export function getTikoraLiveParticipantUserId(participant: { identity: string; metadata?: string }): string {
  try {
    const metadata = JSON.parse(participant.metadata || '{}') as { userId?: unknown }
    if (typeof metadata.userId === 'string' && tikoraParticipantUserIdPattern.test(metadata.userId)) {
      return metadata.userId
    }
  } catch {
    // Legacy participants may have no JSON metadata.
  }
  return participant.identity
}

/** Resolve a roster account UUID to its best active LiveKit media session.
 * A user may have a web camera/microphone connection and a separate native
 * Android screen-share connection in the same room. Prefer the active screen
 * share so Mobile gaming stages render gameplay instead of selecting the
 * account's camera-only companion session. The Supabase roster remains the
 * source of participant identity and guest-seat counts.
 */
export function findTikoraLiveRemoteParticipant(room: Room, userId: string) {
  const matches = [...room.remoteParticipants.values()]
    .filter((participant) => getTikoraLiveParticipantUserId(participant) === userId)
  const hasActiveVideoSource = (participant: typeof matches[number], source: Track.Source) =>
    [...participant.videoTrackPublications.values()].some((publication) =>
      !publication.isMuted && publication.source === source && Boolean(publication.track)
    )
  return matches.find((participant) => hasActiveVideoSource(participant, Track.Source.ScreenShare))
    ?? matches.find((participant) =>
      [...participant.videoTrackPublications.values()].some((publication) => !publication.isMuted && Boolean(publication.track))
    )
    ?? room.remoteParticipants.get(userId)
    ?? matches[0]
    ?? null
}

export function findTikoraLiveRemoteParticipantBySource(room: Room, userId: string, source: Track.Source) {
  return [...room.remoteParticipants.values()].find((participant) =>
    getTikoraLiveParticipantUserId(participant) === userId &&
    [...participant.videoTrackPublications.values()].some((publication) =>
      !publication.isMuted && publication.source === source && publication.track?.kind === Track.Kind.Video
    )
  ) ?? null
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

async function withTikoraMediaTimeout<T>(operation: Promise<T>, device: 'camera' | 'microphone', timeoutMs = 20_000): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => {
          const error = new Error(`Tikora ${device} startup timed out after ${Math.round(timeoutMs / 1000)} seconds. Check the browser or device permission prompt, then try again.`)
          error.name = 'TimeoutError'
          reject(error)
        }, timeoutMs)
      }),
    ])
  } finally {
    if (timeout !== undefined) clearTimeout(timeout)
  }
}

export async function connectToTikoraRoom({ roomName, canPublish = false, diagnostics }: LiveJoinOptions): Promise<Room> {
  if (!supabase) {
    throw new Error('Tikora Supabase connection is unavailable. LIVE cannot start until the production Supabase connection is configured.')
  }
  if (diagnostics) recordTikoraLiveDiagnostic('token_request_started', diagnostics, { stage: 'token_request' })
  // Every LiveKit broadcast connection gets its own identity. The stable
  // account UUID remains in token metadata for roster and moderation actions.
  const connectionId = crypto.randomUUID()
  let data: { url: string; token: string }
  try {
    data = await tikoraApi<{ url: string; token: string }>('/v1/live/token', {
      method: 'POST',
      body: { roomName, canPublish, connectionId },
    })
    if (!data?.token || !data?.url) {
      throw new Error('Tikora could not obtain a LiveKit room token. Check the livekit-token Edge Function.')
    }
    if (diagnostics) recordTikoraLiveDiagnostic('token_received', diagnostics, { stage: 'token_response', userCanPublish: canPublish })
  } catch (error) {
    if (diagnostics) recordTikoraLiveDiagnostic('livekit_connect_failed', diagnostics, {
      stage: 'token_request',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    })
    throw error
  }
  const room = new Room({ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: false })
  if (diagnostics) {
    room.on(RoomEvent.Disconnected, (reason) => {
      recordTikoraLiveDiagnostic('participant_disconnected', diagnostics, {
        disconnectReason: reason ? String(reason) : 'UNKNOWN',
        stage: 'livekit_room',
        online: typeof navigator !== 'undefined' ? navigator.onLine : true,
        pageVisible: typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
      })
    })
    room.on(RoomEvent.SignalReconnecting, () => {
      recordTikoraLiveDiagnostic('signal_reconnecting', diagnostics, {
        stage: 'signaling_websocket',
        online: typeof navigator !== 'undefined' ? navigator.onLine : true,
        pageVisible: typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
      })
    })
    room.on(RoomEvent.SignalConnected, () => {
      recordTikoraLiveDiagnostic('signal_connected', diagnostics, { stage: 'signaling_websocket' })
    })
    room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
      if (participant.identity !== room.localParticipant.identity) return
      const network = typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
        : undefined
      recordTikoraLiveDiagnostic('connection_quality_changed', diagnostics, {
        stage: 'local_media_connection',
        connectionQuality: String(quality),
        effectiveType: network?.effectiveType,
        online: typeof navigator !== 'undefined' ? navigator.onLine : true,
        pageVisible: typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
      })
    })
  }
  try {
    if (diagnostics) recordTikoraLiveDiagnostic('livekit_connect_started', diagnostics, { stage: 'websocket_connect' })
    await room.connect(normalizeTikoraLiveKitUrl(data.url), data.token)
    if (diagnostics) recordTikoraLiveDiagnostic('livekit_connected', diagnostics, { stage: 'websocket_connected' })
    return room
  } catch (error) {
    if (diagnostics) recordTikoraLiveDiagnostic('livekit_connect_failed', diagnostics, {
      stage: 'websocket_connect',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    })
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
  diagnostics?: TikoraLiveDiagnosticContext,
): Promise<boolean> {
  const microphoneOptions = {
    noiseSuppression: audioProcessing.noiseSuppression ?? true,
    echoCancellation: audioProcessing.echoCancellation ?? true,
    autoGainControl: audioProcessing.autoGainControl ?? true,
  }
  // Microphone denial must not cancel a camera or gameplay LIVE.
  if (mode === 'camera') {
    const participant = room.localParticipant
    const resolution = quality === 'Standard'
      ? VideoPresets.h720.resolution
      : quality === 'High' ? VideoPresets.h1080.resolution : undefined
    const baseOptions = resolution ? { resolution } : {}
    const cameraAttempts: Array<() => Promise<void>> = [
      async () => { await participant.setCameraEnabled(true, { ...baseOptions, facingMode: 'user' }) },
      // Some desktop webcams and Android WebViews reject facingMode even
      // though a usable camera is available. Retry with the browser default.
      async () => { await participant.setCameraEnabled(true, baseOptions) },
    ]

    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
        const cameras = (await navigator.mediaDevices.enumerateDevices())
          .filter((device) => device.kind === 'videoinput' && device.deviceId)
        for (const camera of cameras) {
          cameraAttempts.push(async () => { await participant.setCameraEnabled(true, {
            ...baseOptions,
            deviceId: camera.deviceId,
          }) })
        }
      }
    } catch {
      // Device enumeration can be restricted before permission; the browser
      // default capture attempt above remains available.
    }

    let cameraStarted = false
    let lastCameraError: unknown = null
    for (let attempt = 0; attempt < cameraAttempts.length; attempt += 1) {
      try {
        if (attempt > 0) await participant.setCameraEnabled(false).catch(() => undefined)
        const cameraStart = cameraAttempts[attempt]()
        try {
          await withTikoraMediaTimeout(cameraStart, 'camera')
        } catch (error) {
          if (error instanceof Error && error.name === 'TimeoutError') {
            // If the browser permission prompt resolves after our deadline,
            // stop the late track instead of publishing it after Go Live failed.
            void cameraStart.then(() => participant.setCameraEnabled(false)).catch(() => undefined)
          }
          throw error
        }
        const publication = [...participant.videoTrackPublications.values()]
          .find((item) => item.source === Track.Source.Camera && item.track)
        const mediaTrack = publication?.track?.mediaStreamTrack
        if (!mediaTrack || mediaTrack.readyState !== 'live') {
          throw new Error('LiveKit did not produce a live camera track.')
        }
        if (mediaTrack.muted) {
          const unmuted = await new Promise<boolean>((resolve) => {
            const timeout = setTimeout(() => finish(false), 2500)
            const finish = (value: boolean) => {
              clearTimeout(timeout)
              mediaTrack.removeEventListener('unmute', onUnmute)
              resolve(value)
            }
            const onUnmute = () => finish(true)
            mediaTrack.addEventListener('unmute', onUnmute, { once: true })
            if (!mediaTrack.muted) finish(true)
          })
          if (!unmuted) throw new Error('The selected camera did not begin sending video.')
        }
        cameraStarted = true
        if (diagnostics) recordTikoraLiveDiagnostic('camera_published', diagnostics, { cameraPublished: true, stage: 'camera_capture' })
        break
      } catch (error) {
        lastCameraError = error
        // A permission prompt that never resolves must not trigger repeated
        // camera-device attempts or leave Go Live spinning indefinitely.
        if (error instanceof Error && error.name === 'TimeoutError') break
      }
    }

    if (!cameraStarted) {
      if (diagnostics) recordTikoraLiveDiagnostic('camera_capture_failed', diagnostics, { errorName: lastCameraError instanceof Error ? lastCameraError.name : 'CameraError', stage: 'camera_capture' })
      if (lastCameraError instanceof Error && lastCameraError.name === 'TimeoutError') throw lastCameraError
      const message = lastCameraError instanceof Error ? lastCameraError.message : 'Camera access failed.'
      if (/notallowederror|permission|denied/i.test(message)) {
        throw new Error('Tikora needs camera permission to start a video LIVE. Allow camera access in your browser or device settings, then try again.')
      }
      throw new Error('Tikora could not start a working camera: ' + message)
    }
  }
  let microphoneStart: Promise<unknown> | null = null
  try {
    microphoneStart = room.localParticipant.setMicrophoneEnabled(true, microphoneOptions)
    await withTikoraMediaTimeout(microphoneStart, 'microphone')
    if (diagnostics) recordTikoraLiveDiagnostic('microphone_published', diagnostics, { microphonePublished: true, stage: 'microphone_capture' })
    return true
  } catch (error) {
    if (diagnostics) recordTikoraLiveDiagnostic('microphone_capture_failed', diagnostics, { errorName: error instanceof Error ? error.name : 'MicrophoneError', stage: 'microphone_capture' })
    if (error instanceof Error && error.name === 'TimeoutError' && microphoneStart) {
      // If permission is granted after timeout, immediately disable that late
      // publication; the user can enable the mic from the room controls.
      void microphoneStart.then(() => room.localParticipant.setMicrophoneEnabled(false)).catch(() => undefined)
    }
    if (mode === 'audio_only') {
      if (error instanceof Error && error.name === 'TimeoutError') throw error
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
  roomName?: string,
): Promise<LocalTrackPublication | undefined> {
  if (isNativeGameWaveCaptureAvailable()) {
    if (!roomName) throw new Error('The active Tikora LIVE room could not be identified for native gameplay capture.')
    if (!supabase) throw new Error('Tikora authentication is unavailable. Reconnect your account and try again.')
    const { data, error } = await supabase.auth.getSession()
    const accessToken = data.session?.access_token
    if (error || !accessToken) throw new Error('Your Tikora session expired. Sign in again before sharing gameplay.')
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? ''
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || ''
    if (!supabaseUrl || !supabaseAnonKey) throw new Error('Tikora is missing its public Supabase connection settings.')
    await startNativeGameWaveCapture({ roomName, supabaseUrl, supabaseAnonKey, accessToken }, onStopped)
    return undefined
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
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
  if (isNativeGameWaveCaptureAvailable()) {
    await stopNativeGameWaveCapture()
    return
  }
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
  backgroundName?: string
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
  let lastRenderAt = 0
  const backgroundCanvas = document.createElement('canvas')
  backgroundCanvas.width = canvas.width
  backgroundCanvas.height = canvas.height
  const backgroundContext = backgroundCanvas.getContext('2d', { willReadFrequently: true })
  if (!backgroundContext) throw new Error('Could not initialize the LIVE green-screen renderer.')
  const render = (timestamp = 0) => {
    if (timestamp - lastRenderAt >= 1000 / 30) {
      lastRenderAt = timestamp
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      const width = canvas.width
      const height = canvas.height
      context.clearRect(0, 0, width, height)
      const backgroundName = options.backgroundName ?? 'Original'
      if (backgroundName !== 'Original') {
        drawTikoraLiveBackground(context, width, height, backgroundName)
        backgroundContext.clearRect(0, 0, width, height)
        backgroundContext.save()
        backgroundContext.drawImage(video, 0, 0, width, height)
        backgroundContext.restore()
        const frame = backgroundContext.getImageData(0, 0, width, height)
        const pixels = frame.data
        for (let pixel = 0; pixel < pixels.length; pixel += 4) {
          const red = pixels[pixel]
          const green = pixels[pixel + 1]
          const blue = pixels[pixel + 2]
          const greenDominance = green - Math.max(red, blue)
          if (green > 68 && greenDominance > 34 && green > red * 1.18 && green > blue * 1.12) {
            pixels[pixel + 3] = 0
          } else if (green > 62 && greenDominance > 19 && green > red * 1.12 && green > blue * 1.08) {
            const edgeAlpha = Math.max(0, Math.min(1, (34 - greenDominance) / 15))
            pixels[pixel + 3] = Math.round(pixels[pixel + 3] * edgeAlpha)
          }
        }
        backgroundContext.putImageData(frame, 0, 0)
        context.save()
        context.filter = liveVideoFilter(options.effectName ?? '')
        context.drawImage(backgroundCanvas, 0, 0, width, height)
        context.restore()
      } else {
        context.save()
        context.filter = liveVideoFilter(options.effectName ?? '')
        context.drawImage(video, 0, 0, width, height)
        context.restore()
      }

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
    }
    animationFrame = requestAnimationFrame(render)
  }
  animationFrame = requestAnimationFrame(render)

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
    'Cute Hearts': 'saturate(1.12) brightness(1.04)',
    'Pink Hearts': 'saturate(1.25) hue-rotate(-8deg)',
    'Star Rain': 'contrast(1.06) brightness(1.12)',
    'Snowburst': 'saturate(.72) brightness(1.16)',
    'Club Lights': 'saturate(1.45) contrast(1.08)',
    'Club Mood': 'hue-rotate(28deg) saturate(1.35)',
    'Throb': 'contrast(1.18) saturate(1.2)',
    'Trembling': 'contrast(1.08) saturate(1.08)',
    'Iridescent': 'saturate(1.42) hue-rotate(12deg)',
    'Blue Mosaic': 'hue-rotate(165deg) saturate(1.18)',
    'Heart Rays': 'saturate(1.26) brightness(1.08)',
    'Chroma Zoom': 'saturate(1.5) contrast(1.12)',
    'Black Flash': 'brightness(.78) contrast(1.28)',
    'Flicker': 'contrast(1.15) brightness(1.06)',
    'Unreal II': 'saturate(1.6) contrast(1.08)',
    'White Flash': 'brightness(1.22) contrast(.9)',
    'Clean Portrait': 'contrast(1.04) saturate(1.03)',
    'Warm Studio': 'sepia(.12) saturate(1.12)',
    'Opening Spark': 'brightness(1.16) saturate(1.32) contrast(1.06)',
    'Closing Glow': 'sepia(.16) brightness(1.13) saturate(1.22)',
    'Golden Hour': 'sepia(.2) saturate(1.22) brightness(1.08)',
    'Negative Split': 'invert(.7) contrast(1.15)',
    'Negative Wave': 'invert(.45) hue-rotate(160deg)',
    'Color Negative': 'invert(1) hue-rotate(180deg)',
    'VHS Glitch': 'contrast(1.18) saturate(1.35) hue-rotate(-10deg)',
    'Light Leaks': 'brightness(1.16) saturate(1.22)',
    'Comic Book': 'contrast(1.55) saturate(1.5)',
    'Surveillance': 'grayscale(1) contrast(1.2)',
    'Quick Speed': 'contrast(1.12) saturate(1.14)',
  }
  return filters[effectName] ?? 'none'
}


function drawTikoraLiveBackground(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  name: string,
): void {
  const gradient = context.createLinearGradient(0, 0, 0, height)
  if (name === 'Island sunset') {
    gradient.addColorStop(0, '#ffbf83')
    gradient.addColorStop(.48, '#d76b86')
    gradient.addColorStop(1, '#34295e')
  } else if (name === 'Ocean dusk') {
    gradient.addColorStop(0, '#a0d9e7')
    gradient.addColorStop(.45, '#287eaa')
    gradient.addColorStop(1, '#102b57')
  } else {
    gradient.addColorStop(0, '#392b67')
    gradient.addColorStop(.55, '#171d43')
    gradient.addColorStop(1, '#090d20')
  }
  context.save()
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  if (name === 'Island sunset') {
    context.beginPath()
    context.arc(width * .76, height * .28, Math.min(width, height) * .11, 0, Math.PI * 2)
    context.fillStyle = 'rgba(255, 244, 201, .88)'
    context.fill()
  } else if (name === 'Ocean dusk') {
    context.fillStyle = 'rgba(9, 33, 69, .28)'
    context.fillRect(0, height * .62, width, height * .38)
    context.fillStyle = 'rgba(255, 255, 255, .16)'
    for (let line = 0; line < 5; line++) {
      context.fillRect(width * .08, height * (.68 + line * .055), width * (.55 + (line % 2) * .2), 2)
    }
  } else {
    context.beginPath()
    context.arc(width * .78, height * .2, Math.min(width, height) * .23, 0, Math.PI * 2)
    context.fillStyle = 'rgba(129, 97, 211, .16)'
    context.fill()
  }
  context.restore()
}
