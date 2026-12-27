import { Capacitor, registerPlugin } from '@capacitor/core'

export type NativeCallAudioRoute = 'auto' | 'speaker' | 'earpiece' | 'bluetooth' | 'wired'

export type NativeCallAudioRouteInfo = {
  id: NativeCallAudioRoute
  label: string
}

type AvailableRoutesResult = {
  routes: NativeCallAudioRouteInfo[]
  activeRoute: NativeCallAudioRoute
  bluetoothPermissionGranted: boolean
}

type SelectedRouteResult = {
  active: boolean
  route: NativeCallAudioRoute
  label: string
}

type TikoraCallAudioNativePlugin = {
  getAvailableRoutes(): Promise<AvailableRoutesResult>
  setAudioRoute(options: { route: NativeCallAudioRoute }): Promise<SelectedRouteResult>
  restoreAudioRoute(): Promise<{ restored: boolean }>
}

const TikoraCallAudioNative = registerPlugin<TikoraCallAudioNativePlugin>('TikoraCallAudio')

export function supportsNativeTikoraCallAudio(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export async function getNativeTikoraCallAudioRoutes(): Promise<AvailableRoutesResult> {
  if (!supportsNativeTikoraCallAudio()) {
    return { routes: [], activeRoute: 'auto', bluetoothPermissionGranted: false }
  }
  return TikoraCallAudioNative.getAvailableRoutes()
}

export async function setNativeTikoraCallAudioRoute(route: NativeCallAudioRoute): Promise<SelectedRouteResult> {
  if (!supportsNativeTikoraCallAudio()) {
    throw new Error('Native call audio routing is only available in the Tikora Android app.')
  }
  return TikoraCallAudioNative.setAudioRoute({ route })
}

export async function restoreNativeTikoraCallAudioRoute(): Promise<void> {
  if (!supportsNativeTikoraCallAudio()) return
  await TikoraCallAudioNative.restoreAudioRoute()
}
