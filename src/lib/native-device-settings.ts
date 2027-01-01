import { Capacitor, registerPlugin } from '@capacitor/core'

export type TikoraDeviceSettingsSurface =
  | 'wifi'
  | 'internet'
  | 'bluetooth'
  | 'airplane'
  | 'sim_manager'
  | 'mobile_data'
  | 'data_roaming'
  | 'network_selection'
  | 'my_number'
  | 'wifi_calling'
  | 'mobile_network'
  | 'carrier_services'
  | 'sim_pin'
  | 'esim'
  | 'hotspot'
  | 'ethernet'
  | 'vpn'
  | 'private_dns'
  | 'printing'
  | 'connected_devices'
  | 'location'
  | 'display'
  | 'sound'
  | 'headphone_safety'
  | 'battery'
  | 'battery_usage'
  | 'home'
  | 'search'
  | 'security'
  | 'emergency_sos'
  | 'captioning'
  | 'accessibility'
  | 'date_time'
  | 'language'
  | 'notifications'
  | 'app_details'
  | 'apps'

export type TikoraBatterySnapshot = {
  available: boolean
  levelPercent: number | null
  charging: boolean | null
  status: string | null
  healthCondition: string | null
  temperatureCelsius: number | null
  voltageMillivolts: number | null
  currentMicroamps: number | null
  chargeCounterMicroampHours: number | null
}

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
  getBatteryStatus(): Promise<TikoraBatterySnapshot>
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

export async function getTikoraBatterySnapshot(): Promise<TikoraBatterySnapshot | null> {
  if (!supportsTikoraDeviceSettings()) return null
  return NativeDeviceSettings.getBatteryStatus()
}
