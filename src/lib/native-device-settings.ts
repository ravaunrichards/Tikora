import { Capacitor, registerPlugin } from '@capacitor/core'

export type TikoraDeviceSettingsSurface =
  | 'wifi'
  | 'internet'
  | 'bluetooth'
  | 'airplane'
  | 'sim_manager'
  | 'mobile_data'
  | 'hotspot'
  | 'ethernet'
  | 'vpn'
  | 'private_dns'
  | 'printing'
  | 'connected_devices'
  | 'location'
  | 'display'
  | 'sound'
  | 'battery'
  | 'security'
  | 'accessibility'
  | 'date_time'
  | 'language'
  | 'notifications'
  | 'app_details'
  | 'apps'

type TikoraDeviceSettingsPlugin = {
  openSettings(options: { surface: TikoraDeviceSettingsSurface }): Promise<{
    opened: boolean
    surface: TikoraDeviceSettingsSurface
    delegatedToAndroid: boolean
  }>
  getSupportedSurfaces(): Promise<{
    surfaces: TikoraDeviceSettingsSurface[]
    delegatedToAndroid: boolean
  }>
}

const NativeDeviceSettings = registerPlugin<TikoraDeviceSettingsPlugin>('TikoraDeviceSettings')

export function supportsTikoraDeviceSettings(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export async function openTikoraDeviceSettings(surface: TikoraDeviceSettingsSurface) {
  if (!supportsTikoraDeviceSettings()) {
    throw new Error('Open device settings from the Tikora Android app. Browser settings are managed by your operating system.')
  }
  return NativeDeviceSettings.openSettings({ surface })
}

export async function getTikoraDeviceSettingsSurfaces() {
  if (!supportsTikoraDeviceSettings()) return []
  const result = await NativeDeviceSettings.getSupportedSurfaces()
  return result.surfaces
}
