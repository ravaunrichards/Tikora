/** Public TIKORA platform feature boundary. */
export const moduleId = 'platform' as const
export { default as ScreenRenderBoundary } from '../../ScreenRenderBoundary'
export { default as NavigationAccordion, type NavigationAccordionCategory, type NavigationAccordionItem } from '../../NavigationAccordion'
export { default as Tikora3DModelViewer } from '../../Tikora3DModelViewer'
export { default as Faq } from '../../Faq'
export { default as ScreenTime } from '../../ScreenTime'
export { default as SettingsPrivacyCenter } from '../../SettingsPrivacyCenter'
export { default as SettingsDeviceHub } from '../../SettingsDeviceHub'
export { default as SettingsServicesCenter } from '../../SettingsServicesCenter'
export { default as DeviceConnectionsCenter } from '../../DeviceConnectionsCenter'
export { default as ModesRoutinesCenter, type ModeSettings } from '../../ModesRoutinesCenter'
export { default as TikoraNetworkFeature } from '../../TikoraNetworkFeature'
export { TikoraIcon3D, TIKORA_ICON_LIBRARY } from '../../TikoraIcon3D'

export { default as Brand } from './components/Brand'
export { default as PageHeading } from './components/PageHeading'
