import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type GameWaveNativeCaptureOptions = {
  roomName: string
  /** Set only for a GameWave room; leave absent for the existing TIKORA LIVE capture path. */
  gameWaveRoomId?: string
  supabaseUrl: string
  supabaseAnonKey: string
  accessToken: string
}

type GameWaveCapturePlugin = {
  startScreenShare(options: GameWaveNativeCaptureOptions): Promise<{ active: boolean }>
  stopScreenShare(): Promise<{ active: boolean }>
  addListener(
    eventName: 'screenShareStopped',
    listener: () => void,
  ): Promise<PluginListenerHandle>
}

const NativeGameWaveCapture = registerPlugin<GameWaveCapturePlugin>('GameWaveCapture')
let stopListener: PluginListenerHandle | undefined

export function isNativeGameWaveCaptureAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

/** Start a screen-video-only LiveKit publisher in an authorized LIVE or GameWave room. */
export async function startNativeGameWaveCapture(
  options: GameWaveNativeCaptureOptions,
  onStopped?: () => void,
): Promise<void> {
  if (!isNativeGameWaveCaptureAvailable()) {
    throw new Error('Native GameWave capture is available only in the Tikora Android app.')
  }
  if (stopListener) {
    await stopListener.remove()
    stopListener = undefined
  }
  if (onStopped) {
    stopListener = await NativeGameWaveCapture.addListener('screenShareStopped', onStopped)
  }
  try {
    await NativeGameWaveCapture.startScreenShare(options)
  } catch (error) {
    await stopListener?.remove()
    stopListener = undefined
    throw error
  }
}

export async function stopNativeGameWaveCapture(): Promise<void> {
  if (!isNativeGameWaveCaptureAvailable()) return
  try {
    await NativeGameWaveCapture.stopScreenShare()
  } finally {
    await stopListener?.remove()
    stopListener = undefined
  }
}
