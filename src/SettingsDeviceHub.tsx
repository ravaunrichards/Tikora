import { useMemo, useState } from 'react'
import { openTikoraDeviceSettings, supportsTikoraDeviceSettings, type TikoraDeviceSettingsSurface } from './lib/native-device-settings'
import './settings-device-hub.css'

type SettingsHubScreen =
  | 'account-legacy' | 'wallet' | 'buyer-centre' | 'connections' | 'settings-services' | 'screen-time'
  | 'themes' | 'wallpaper' | 'discover' | 'modes-routines' | 'studio'
  | 'phone' | 'offline-videos' | 'media-player'

type HubAction =
  | { kind: 'screen'; screen: SettingsHubScreen }
  | { kind: 'anchor'; id: string }
  | { kind: 'device'; surface: TikoraDeviceSettingsSurface }
  | { kind: 'info' }

type HubEntry = {
  title: string
  description: string
  action: HubAction
  status?: string
  statusTone?: 'available' | 'limited' | 'unavailable'
}

type HubGroup = {
  id: string
  title: string
  description: string
  entries: HubEntry[]
}

const groups: HubGroup[] = [
  {
    id: 'account',
    title: 'Personal information and account',
    description: 'Your TIKORA identity, sign-in, continuity and profile protection.',
    entries: [
      { title: 'Personal information', description: 'Review your private profile information and date of birth.', action: { kind: 'anchor', id: 'settings-personal-info' }, status: 'Available', statusTone: 'available' },
      { title: 'Sign-in & security', description: 'Manage account access, account switching, deactivation and deletion.', action: { kind: 'anchor', id: 'settings-account-security' }, status: 'Available', statusTone: 'available' },
      { title: 'Legacy contact', description: 'Nominate a TIKORA contact and require their explicit acceptance before a separate identity and legal review. Acceptance does not grant account access.', action: { kind: 'screen', screen: 'account-legacy' }, status: 'Available', statusTone: 'available' },
    ],
  },
  {
    id: 'payments',
    title: 'Payment and shipping',
    description: 'Open the existing TIKORA wallet and marketplace workflows.',
    entries: [
      { title: 'Payment methods and billing', description: 'Open TIKORA Wallet and the existing payment and checkout services.', action: { kind: 'screen', screen: 'wallet' }, status: 'Available', statusTone: 'available' },
      { title: 'Shipping addresses and orders', description: 'Manage marketplace buyer addresses, order details and supported shipping workflows.', action: { kind: 'screen', screen: 'buyer-centre' }, status: 'Available', statusTone: 'available' },
    ],
  },
  {
    id: 'cloud-family',
    title: 'Cloud, family and device safety',
    description: 'Distinguish available account preferences from cloud or device services that still require implementation.',
    entries: [
      { title: 'TIKORA site storage', description: 'Review browser-reported storage, clear TIKORA cache and remove local offline downloads.', action: { kind: 'anchor', id: 'settings-site-storage' }, status: 'Available · this device', statusTone: 'available' },
      { title: 'Files and offline downloads', description: 'Open your locally saved TIKORA media downloads.', action: { kind: 'screen', screen: 'offline-videos' }, status: 'Available', statusTone: 'available' },
      { title: 'iCloud storage', description: 'Open TIKORA Cloud Files for encrypted cloud storage. Native Apple iCloud/CloudKit account linking still requires an Apple-native target and entitlement; never enter your Apple ID in TIKORA.', action: { kind: 'screen', screen: 'settings-services' }, status: 'TIKORA Cloud available · iCloud not connected', statusTone: 'limited' },
      { title: 'TIKORA Cloud Files', description: 'Store and retrieve files encrypted on your device before upload. Your recovery passphrase is never stored.', action: { kind: 'screen', screen: 'settings-services' }, status: 'Available', statusTone: 'available' },
      { title: 'Family', description: 'Create a TIKORA Family group, invite members and manage guardian/child membership and supervision settings.', action: { kind: 'screen', screen: 'settings-services' }, status: 'Available', statusTone: 'available' },
      { title: 'Find my device', description: 'Register devices, optionally share a one-time location and remove devices from your TIKORA registry. This is not Apple Find My or Google Find Hub.', action: { kind: 'screen', screen: 'settings-services' }, status: 'Opt-in device registry', statusTone: 'limited' },
    ],
  },
  {
    id: 'mobile',
    title: 'Mobile services and SIM',
    description: 'These controls are owned by Android, the phone manufacturer and your carrier. TIKORA never simulates carrier settings.',
    entries: [
      { title: 'Mobile data', description: 'Open the operating-system mobile data controls.', action: { kind: 'device', surface: 'mobile_data' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Track data usage', description: 'View the operating-system data usage counters and limit controls where available.', action: { kind: 'device', surface: 'mobile_data' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Mobile data roaming', description: 'Open carrier roaming settings. Charges and availability are controlled by your carrier.', action: { kind: 'device', surface: 'data_roaming' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Network selection', description: 'Open supported network-operator selection. Manual selection may be hidden by the carrier.', action: { kind: 'device', surface: 'network_selection' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'My number', description: 'Open device information. A SIM or carrier may not expose its phone number to Android.', action: { kind: 'device', surface: 'my_number' }, status: 'May be unavailable', statusTone: 'limited' },
      { title: 'Wi-Fi calling', description: 'Open carrier/network settings where the device exposes a Wi-Fi Calling option.', action: { kind: 'device', surface: 'wifi_calling' }, status: 'Carrier-dependent', statusTone: 'limited' },
      { title: 'Mobile data network and APN', description: 'Open network/APN settings when the device and carrier allow access.', action: { kind: 'device', surface: 'mobile_network' }, status: 'Carrier-dependent', statusTone: 'limited' },
      { title: 'Network provider services', description: 'Review SIM and operator settings offered by the current carrier.', action: { kind: 'device', surface: 'carrier_services' }, status: 'Carrier-dependent', statusTone: 'limited' },
      { title: 'SIM PIN', description: 'Open Android security/SIM controls. TIKORA never reads, stores or changes your SIM PIN.', action: { kind: 'device', surface: 'sim_pin' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Add eSIM', description: 'Open Android SIM profile management. Activation still requires a compatible device, carrier and supported eUICC flow.', action: { kind: 'device', surface: 'esim' }, status: 'Device and carrier-dependent', statusTone: 'limited' },
    ],
  },
  {
    id: 'battery',
    title: 'Battery and charging',
    description: 'Use device-reported values only. Android and manufacturers control detailed power history and battery-lifespan diagnostics.',
    entries: [
      { title: 'Battery usage and graphs', description: 'Open device Settings and select Battery. Per-app usage graphs vary by Android version and manufacturer.', action: { kind: 'device', surface: 'battery_usage' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Battery health and charging', description: 'Open device battery settings. TIKORA can show supported current status, but does not invent a battery lifespan percentage.', action: { kind: 'device', surface: 'battery' }, status: 'Limited telemetry', statusTone: 'limited' },
    ],
  },
  {
    id: 'accessibility',
    title: 'Accessibility',
    description: 'TIKORA in-app accessibility preferences and device-level accessibility settings.',
    entries: [
      { title: 'Vision', description: 'Adjust TIKORA font size and contrast.', action: { kind: 'anchor', id: 'settings-accessibility' }, status: 'Available', statusTone: 'available' },
      { title: 'Physical and motor', description: 'Increase TIKORA touch targets and reduce motion.', action: { kind: 'anchor', id: 'settings-accessibility' }, status: 'Available', statusTone: 'available' },
      { title: 'Hearing', description: 'Open device captioning and hearing settings where Android supports them.', action: { kind: 'device', surface: 'captioning' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Speech', description: 'TIKORA call-name announcements are available in communication preferences; speech and voice-access settings remain device-managed.', action: { kind: 'anchor', id: 'settings-accessibility' }, status: 'Mixed support', statusTone: 'limited' },
      { title: 'Accessories', description: 'Manage supported Bluetooth, keyboard and connected-device settings.', action: { kind: 'device', surface: 'connected_devices' }, status: 'System-managed', statusTone: 'limited' },
    ],
  },
  {
    id: 'general',
    title: 'General and app experience',
    description: 'Open TIKORA app experiences or the real device settings when the operating system owns the control.',
    entries: [
      { title: 'General', description: 'Return to the TIKORA settings overview.', action: { kind: 'anchor', id: 'settings-general' }, status: 'Available', statusTone: 'available' },
      { title: 'Composition', description: 'Open Creator Studio and its supported capture and composition tools.', action: { kind: 'screen', screen: 'studio' }, status: 'Available', statusTone: 'available' },
      { title: 'Display and brightness', description: 'Open Android display settings. System brightness remains OS-controlled.', action: { kind: 'device', surface: 'display' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Fonts', description: 'Adjust TIKORA text scaling and readability preferences.', action: { kind: 'anchor', id: 'settings-accessibility' }, status: 'Available', statusTone: 'available' },
      { title: 'Home screen and app library', description: 'Open Android Home selection settings where supported; launcher app-library layout remains launcher-controlled.', action: { kind: 'device', surface: 'home' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Search', description: 'Open TIKORA discovery and search.', action: { kind: 'screen', screen: 'discover' }, status: 'Available', statusTone: 'available' },
      { title: 'Focus', description: 'Manage TIKORA Modes and Routines.', action: { kind: 'screen', screen: 'modes-routines' }, status: 'Available', statusTone: 'available' },
      { title: 'Headphone safety', description: 'Open Android sound settings. Exposure warnings and safe-listening controls depend on the device.', action: { kind: 'device', surface: 'headphone_safety' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Face ID and passcode', description: 'The native Android app offers an optional TIKORA app lock using strong biometrics and the secure device credential on supported Android versions. iOS Face ID still requires an Apple-native target. Open the device security settings to manage the operating-system passcode and biometric enrollment.', action: { kind: 'device', surface: 'security' }, status: 'Android app lock available · iOS pending', statusTone: 'limited' },
      { title: 'Emergency SOS', description: 'Open available Android safety settings. This does not place an emergency call or replace the device emergency workflow.', action: { kind: 'device', surface: 'emergency_sos' }, status: 'System-managed', statusTone: 'limited' },
      { title: 'Video calling', description: 'Open TIKORA voice and video calling. This is TIKORA calling, not Apple FaceTime.', action: { kind: 'screen', screen: 'phone' }, status: 'Available', statusTone: 'available' },
      { title: 'Files', description: 'Open TIKORA offline media and downloaded files.', action: { kind: 'screen', screen: 'offline-videos' }, status: 'Available', statusTone: 'available' },
      { title: 'Media library', description: 'Open TIKORA local media playback and library tools.', action: { kind: 'screen', screen: 'media-player' }, status: 'Available', statusTone: 'available' },
      { title: 'Screen Time', description: 'Review TIKORA foreground usage and reminders. This is not a device-wide usage monitor.', action: { kind: 'screen', screen: 'screen-time' }, status: 'Available · TIKORA only', statusTone: 'available' },
      { title: 'Themes and appearance', description: 'Personalize TIKORA themes, wallpapers and supported appearance options.', action: { kind: 'screen', screen: 'themes' }, status: 'Available', statusTone: 'available' },
    ],
  },
]

function getEntryText(entry: HubEntry): string {
  return (entry.title + ' ' + entry.description + ' ' + (entry.status ?? '')).toLowerCase()
}

export default function SettingsDeviceHub({
  onNavigate,
  onNotify,
}: {
  onNavigate: (screen: SettingsHubScreen) => void
  onNotify: (message: string) => void
}) {
  const [search, setSearch] = useState('')
  const [activeGroup, setActiveGroup] = useState('all')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const nativeAvailable = supportsTikoraDeviceSettings()
  const visibleGroups = useMemo(() => groups
    .filter((group) => activeGroup === 'all' || group.id === activeGroup)
    .map((group) => ({
      ...group,
      entries: group.entries.filter((entry) => !search.trim() || (group.title + ' ' + getEntryText(entry)).includes(search.trim().toLowerCase())),
    }))
    .filter((group) => group.entries.length > 0), [activeGroup, search])

  const activate = async (entry: HubEntry) => {
    if (entry.action.kind === 'info') return
    if (entry.action.kind === 'screen') {
      onNavigate(entry.action.screen)
      return
    }
    if (entry.action.kind === 'anchor') {
      const target = document.getElementById(entry.action.id)
      if (!target) {
        onNotify('That TIKORA settings section could not be found in this view.')
        return
      }
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    if (!nativeAvailable) {
      onNotify('Your operating system owns this control. Open your device Settings app; TIKORA native system-settings handoffs are currently available on Android only.')
      return
    }
    const key = entry.title
    setBusyKey(key)
    try {
      const result = await openTikoraDeviceSettings(entry.action.surface)
      if (!result.opened) throw new Error('Android did not confirm that the settings screen opened.')
      onNotify('Opened Android settings for ' + entry.title + '.')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'The device settings screen could not be opened.')
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <section className="settings-device-hub panel-card" aria-labelledby="settings-device-hub-title" id="settings-general">
      <header className="sdh-heading">
        <div><span className="eyebrow">TIKORA SETTINGS</span><h2 id="settings-device-hub-title">Settings and Device Hub</h2><p>Search account, privacy, payment, accessibility and device settings from one place.</p></div>
        <span className={nativeAvailable ? 'sdh-platform is-available' : 'sdh-platform'}>{nativeAvailable ? 'Android integration' : 'Cross-platform app settings'}</span>
      </header>
      <label className="sdh-search-label" htmlFor="sdh-settings-search">Search settings</label>
      <input id="sdh-settings-search" className="text-field" type="search" value={search} onChange={(event) => { setSearch(event.target.value); setActiveGroup('all') }} placeholder="Search SIM, roaming, payments, accessibility…" />
      <nav className="sdh-group-nav" aria-label="Settings groups">
        <button type="button" className={activeGroup === 'all' ? 'is-active' : ''} onClick={() => setActiveGroup('all')}>All</button>
        {groups.map((group) => <button type="button" key={group.id} className={activeGroup === group.id ? 'is-active' : ''} onClick={() => { setActiveGroup(group.id); setSearch('') }}>{group.title}</button>)}
      </nav>
      <div className="sdh-groups">
        {visibleGroups.map((group) => <section className="sdh-group" key={group.id}>
          <div className="sdh-group-heading"><div><h3>{group.title}</h3><p>{group.description}</p></div><span>{group.entries.length}</span></div>
          <div className="sdh-entry-grid">
            {group.entries.map((entry) => {
              const pending = entry.action.kind === 'info'
              return <article className="sdh-entry" key={entry.title}>
                <div className="sdh-entry-copy"><div className="sdh-entry-title"><strong>{entry.title}</strong>{entry.status && <span className={'sdh-status ' + (entry.statusTone ?? 'limited')}>{entry.status}</span>}</div><p>{entry.description}</p></div>
                <button type="button" className="sdh-entry-action" disabled={pending || busyKey === entry.title} onClick={() => void activate(entry)}>
                  {pending ? 'Unavailable' : busyKey === entry.title ? 'Opening…' : entry.action.kind === 'device' ? (nativeAvailable ? 'Open device settings →' : 'Use device Settings') : 'Open →'}
                </button>
              </article>
            })}
          </div>
        </section>)}
        {!visibleGroups.length && <div className="sdh-empty">No settings matched your search.</div>}
      </div>
      <p className="sdh-note">Device and carrier settings only open when the current operating system exposes a compatible screen. iCloud/CloudKit remains Apple-entitlement dependent; TIKORA Cloud, Family groups and the opt-in device registry are separate TIKORA services.</p>
    </section>
  )
}
