import { Capacitor, registerPlugin } from '@capacitor/core'

type NativeCallPushPlugin = {
  register(): Promise<{ token: string; notificationsEnabled: boolean }>
  getToken(): Promise<{ token: string; notificationsEnabled: boolean }>
  deleteToken(): Promise<{ unregistered: boolean }>
}

const TikoraNativeCallPush = registerPlugin<NativeCallPushPlugin>('TikoraCallPush')

export function supportsNativeTikoraCallPush() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export async function registerNativeTikoraCallPush() {
  if (!supportsNativeTikoraCallPush()) throw new Error('Native call notifications are only available in the TIKORA Android app.')
  return TikoraNativeCallPush.register()
}

export async function getNativeTikoraCallPushToken() {
  if (!supportsNativeTikoraCallPush()) throw new Error('Native call notifications are only available in the TIKORA Android app.')
  return TikoraNativeCallPush.getToken()
}

export async function deleteNativeTikoraCallPushToken() {
  if (!supportsNativeTikoraCallPush()) return
  await TikoraNativeCallPush.deleteToken()
}
