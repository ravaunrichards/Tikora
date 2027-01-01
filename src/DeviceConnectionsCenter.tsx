import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getTikoraBatterySnapshot,
  openTikoraDeviceSettings,
  supportsTikoraDeviceSettings,
  type TikoraBatterySnapshot,
  type TikoraDeviceSettingsSurface,
} from './lib/native-device-settings'
import './device-connections-center.css'

type ConnectionItem = {
  surface: TikoraDeviceSettingsSurface
  title: string
  subtitle: string
  detail: string
}
type ConnectionGroup = {
  id: string
  title: string
  description: string
  items: ConnectionItem[]
}
const connectionGroups: ConnectionGroup[] = [
  {
    id: 'wireless',
    title: 'Wi-Fi and wireless',
    description: 'Open Android controls for wireless networks and nearby connections.',
    items: [
      { surface: 'wifi', title: 'Wi-Fi', subtitle: 'Networks and saved access points', detail: 'Android manages network selection, saved passwords, scanning and connection security.' },
      { surface: 'internet', title: 'Internet connections', subtitle: 'Wi-Fi and mobile internet panel', detail: 'Open the Android Internet panel to review available network connections.' },
      { surface: 'bluetooth', title: 'Bluetooth', subtitle: 'Headphones, vehicles and accessories', detail: 'Pair, connect, disconnect and manage supported Bluetooth devices in Android.' },
      { surface: 'connected_devices', title: 'Connected devices', subtitle: 'Paired devices and connection preferences', detail: 'Manage connected accessories and supported device services.' },
    ],
  },
  {
    id: 'mobile',
    title: 'SIM and mobile network',
    description: 'SIM, carrier, data, roaming, eSIM and tethering controls stay under Android and your carrier.',
    items: [
      { surface: 'sim_manager', title: 'SIM manager and carrier services', subtitle: 'SIM 1, SIM 2 and preferred SIM', detail: 'SIM availability, preferred SIM, carrier Wi-Fi Calling and cellular registration depend on your phone and carrier.' },
      { surface: 'mobile_data', title: 'Mobile data and data usage', subtitle: 'Usage, limits and data saver controls', detail: 'Review data use and your carrier data settings. TIKORA does not change your plan or carrier limits.' },
      { surface: 'data_roaming', title: 'Mobile data roaming', subtitle: 'Roaming data and carrier charges', detail: 'Open the Android roaming screen when provided by the device. Confirm roaming costs with your carrier before enabling it.' },
      { surface: 'network_selection', title: 'Network selection', subtitle: 'Manual and automatic operator selection', detail: 'Network selection can be restricted or hidden by the carrier. TIKORA only opens the Android operator screen.' },
      { surface: 'my_number', title: 'My number and device information', subtitle: 'Phone number and SIM information', detail: 'Android may show a phone number if the SIM/carrier exposes one. TIKORA does not infer or fabricate a number.' },
      { surface: 'wifi_calling', title: 'Wi-Fi calling', subtitle: 'Carrier calling preferences', detail: 'Wi-Fi Calling settings are manufacturer- and carrier-dependent and may not be exposed to third-party apps.' },
      { surface: 'mobile_network', title: 'Mobile data network and APN', subtitle: 'Network and access-point settings', detail: 'APN configuration may be read-only or unavailable for ordinary apps. Android and carrier permissions apply.' },
      { surface: 'carrier_services', title: 'Network provider services', subtitle: 'Operator and carrier settings', detail: 'Opens the operator settings page. The carrier decides which service options are visible.' },
      { surface: 'sim_pin', title: 'SIM PIN', subtitle: 'SIM lock and security settings', detail: 'TIKORA does not request or store the SIM PIN. Change it only in the device-managed SIM security screen.' },
      { surface: 'esim', title: 'Add or manage eSIM', subtitle: 'eSIM profile and carrier setup', detail: 'Activation requires a compatible eUICC device, carrier provisioning and the operating-system flow.' },
      { surface: 'airplane', title: 'Airplane mode', subtitle: 'System radio controls', detail: 'Android decides which radios are disabled and which services may remain available.' },
      { surface: 'hotspot', title: 'Mobile hotspot and tethering', subtitle: 'Wi-Fi, Bluetooth and USB tethering', detail: 'Change hotspot name, password and connected-device settings where Android, device hardware and carrier allow them.' },
      { surface: 'ethernet', title: 'Ethernet', subtitle: 'Wired network and adapter settings', detail: 'Available only where the device and attached Ethernet adapter expose Android Ethernet settings.' },
    ],
  },
  {
    id: 'network-privacy',
    title: 'Network privacy',
    description: 'Manage encrypted routes and private name resolution using your device controls.',
    items: [
      { surface: 'vpn', title: 'VPN', subtitle: 'Virtual private network connections', detail: 'Add, connect and manage supported VPN providers in Android.' },
      { surface: 'private_dns', title: 'Private DNS', subtitle: 'Encrypted DNS provider settings', detail: 'Set a supported Private DNS provider. Availability depends on Android version and network policy.' },
      { surface: 'location', title: 'Location services', subtitle: 'Device location and app access', detail: 'Review the system location switch and app-level location permission controls.' },
      { surface: 'app_details', title: 'TIKORA app permissions', subtitle: 'Camera, microphone, contacts, location and files', detail: 'Review TIKORA permissions granted by Android and change them at any time.' },
    ],
  },
  {
    id: 'devices',
    title: 'Nearby and device services',
    description: 'Open related Android settings for peripherals and system tools.',
    items: [
      { surface: 'printing', title: 'Printing', subtitle: 'Print services and connected printers', detail: 'Enable print services and manage supported printers.' },
      { surface: 'notifications', title: 'TIKORA app notifications', subtitle: 'System notification permission and channels', detail: 'Manage Android notification permission, lock-screen presentation and available channels.' },
      { surface: 'captioning', title: 'Captions and hearing access', subtitle: 'System caption preferences', detail: 'Android captioning settings are device-managed; TIKORA media must separately provide a caption track to display captions.' },
      { surface: 'headphone_safety', title: 'Sound and headphone settings', subtitle: 'Audio devices and manufacturer sound controls', detail: 'Safe-listening exposure warnings and headphone limits vary by manufacturer and region.' },
      { surface: 'accessibility', title: 'Accessibility settings', subtitle: 'System accessibility services and assistive controls', detail: 'Manage TalkBack, magnification, switch access and other Android accessibility services.' },
      { surface: 'display', title: 'Display and brightness', subtitle: 'Brightness, screen and display preferences', detail: 'System brightness and display settings remain controlled by Android.' },
      { surface: 'security', title: 'Security and biometrics', subtitle: 'Device security and biometric enrollment', detail: 'TIKORA cannot change your Android lock-screen passcode or biometric enrollment.' },
      { surface: 'emergency_sos', title: 'Safety and Emergency', subtitle: 'Available emergency settings', detail: 'This opens the Android safety settings when present. It does not initiate an emergency call.' },
    ],
  },
]

function batteryText(value: number | null, suffix: string) {
  return value === null || !Number.isFinite(value) ? 'Unavailable' : String(value) + suffix
}

export default function DeviceConnectionsCenter({ onNotify }: { onNotify: (message: string) => void }) {
  const [busySurface, setBusySurface] = useState<TikoraDeviceSettingsSurface | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [battery, setBattery] = useState<TikoraBatterySnapshot | null>(null)
  const [batteryLoading, setBatteryLoading] = useState(false)
  const [batteryError, setBatteryError] = useState('')
  const nativeAvailable = supportsTikoraDeviceSettings()

  const refreshBattery = useCallback(async () => {
    if (!nativeAvailable) return
    setBatteryLoading(true)
    setBatteryError('')
    try {
      setBattery(await getTikoraBatterySnapshot())
    } catch (cause) {
      setBatteryError(cause instanceof Error ? cause.message : 'Android battery information is unavailable.')
    } finally {
      setBatteryLoading(false)
    }
  }, [nativeAvailable])

  useEffect(() => { void refreshBattery() }, [refreshBattery])

  const visibleGroups = useMemo(() => connectionGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        !search.trim() || (group.title + ' ' + item.title + ' ' + item.subtitle + ' ' + item.detail)
          .toLowerCase().includes(search.trim().toLowerCase()),
      ),
    }))
    .filter((group) => group.items.length > 0), [search])

  const openSurface = async (surface: TikoraDeviceSettingsSurface, title: string) => {
    setBusySurface(surface)
    setError('')
    try {
      const result = await openTikoraDeviceSettings(surface)
      if (!result.opened) throw new Error('Android did not confirm that the settings screen opened.')
      onNotify('Opened Android settings for ' + title + '.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Android settings could not be opened.')
    } finally {
      setBusySurface(null)
    }
  }

  return (
    <div className="device-connections-center page-stack">
      <header className="device-connections-heading">
        <div><span className="eyebrow">TIKORA DEVICE CENTER</span><h1>Connections</h1><p>One organized place to reach the phone’s real network and connected-device controls.</p></div>
        <span className={nativeAvailable ? 'device-native-status available' : 'device-native-status'}>{nativeAvailable ? 'Android controls available' : 'Android app required'}</span>
      </header>

      <section className="device-connections-explainer panel-card">
        <span className="device-connections-icon">⌁</span>
        <div><strong>Device-managed connections</strong><p>Wi-Fi, SIMs, mobile data, roaming, eSIM, Airplane Mode, hotspot and carrier Wi-Fi Calling are controlled by Android, your device maker and your carrier. These buttons open available system settings; TIKORA does not display simulated switches.</p></div>
      </section>

      <section className="device-battery-summary panel-card" aria-labelledby="device-battery-heading">
        <header><div><span className="eyebrow">DEVICE STATUS</span><h2 id="device-battery-heading">Battery snapshot</h2><p>Current values reported by Android. Open device Settings and select Battery for manufacturer-specific usage graphs and battery-lifespan information.</p></div><button type="button" className="button button-soft" disabled={!nativeAvailable || batteryLoading} onClick={() => void refreshBattery()}>{batteryLoading ? 'Refreshing…' : 'Refresh'}</button></header>
        {batteryError && <div className="device-connections-error" role="alert">{batteryError}</div>}
        {battery?.available ? <div className="device-battery-grid">
          <div><strong>{batteryText(battery.levelPercent, '%')}</strong><small>Remaining charge</small></div>
          <div><strong>{battery.charging === null ? 'Unavailable' : battery.charging ? 'Charging' : 'Not charging'}</strong><small>Power state</small></div>
          <div><strong>{(battery.healthCondition ?? 'Unavailable').replace(/_/g, ' ')}</strong><small>Android-reported condition</small></div>
          <div><strong>{batteryText(battery.temperatureCelsius, ' °C')}</strong><small>Battery temperature</small></div>
          <div><strong>{batteryText(battery.voltageMillivolts, ' mV')}</strong><small>Battery voltage</small></div>
          <div><strong>{batteryText(battery.currentMicroamps === null ? null : Math.round(battery.currentMicroamps / 1000), ' mA')}</strong><small>Instantaneous current</small></div>
        </div> : <p className="device-battery-unavailable">{nativeAvailable ? (batteryLoading ? 'Reading Android battery information…' : 'Battery telemetry is unavailable on this device.') : 'Battery telemetry is available only in the supported native Android app.'}</p>}
        <p className="device-battery-disclaimer">The reported condition (for example, good or overheat) is not a battery health/wear percentage. Unsupported measurements are shown as unavailable rather than estimated.</p>
        <button type="button" className="button button-outline" disabled={!nativeAvailable || busySurface === 'battery_usage'} onClick={() => void openSurface('battery_usage', 'Battery and power settings')}>{busySurface === 'battery_usage' ? 'Opening…' : 'Open device Settings for Battery details'}</button>
      </section>

      <label className="device-connections-search panel-card"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find SIM, roaming, Wi-Fi calling, hotspot, VPN…" aria-label="Search connection settings" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
      {error && <div className="device-connections-error" role="alert">{error}</div>}

      {visibleGroups.map((group) => (
        <section className="device-connections-group panel-card" key={group.id}>
          <header><div><h2>{group.title}</h2><p>{group.description}</p></div><span>{group.items.length} controls</span></header>
          <div className="device-connections-grid">
            {group.items.map((item) => (
              <article className="device-connection-item" key={item.surface}>
                <div className="device-connection-art" aria-hidden="true">{item.surface === 'wifi' || item.surface === 'internet' ? '◉' : item.surface === 'bluetooth' || item.surface === 'headphone_safety' ? 'ᛒ' : item.surface === 'vpn' || item.surface === 'private_dns' ? '◇' : item.surface === 'sim_manager' || item.surface === 'esim' || item.surface === 'sim_pin' ? '▤' : item.surface === 'hotspot' ? '⌁' : item.surface === 'airplane' ? '✈' : item.surface === 'location' ? '⌖' : item.surface === 'battery' || item.surface === 'battery_usage' ? '▥' : '◈'}</div>
                <div className="device-connection-copy"><strong>{item.title}</strong><span>{item.subtitle}</span><p>{item.detail}</p></div>
                <button type="button" className="button button-outline" disabled={!nativeAvailable || busySurface === item.surface} onClick={() => void openSurface(item.surface, item.title)}>
                  {busySurface === item.surface ? 'Opening…' : nativeAvailable ? 'Open settings' : 'Android app required'}
                </button>
              </article>
            ))}
          </div>
        </section>
      ))}

      <section className="device-connections-note panel-card">
        <strong>Important device limitations</strong>
        <p>Manual network selection, roaming, Wi-Fi Calling, SIM PIN, APN editing and eSIM activation may require system or carrier privileges. Android may expose some options and hide others. TIKORA opens the supported system screen instead of claiming to control the radio or carrier.</p>
        <p>Hotspot repeater/Wi-Fi extender mode, concurrent Wi-Fi/mobile-data sharing, tethering over Ethernet and MAC/IP/router changes are not universal Android app controls.</p>
      </section>
    </div>
  )
}
