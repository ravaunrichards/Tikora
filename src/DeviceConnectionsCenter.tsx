import { useMemo, useState } from 'react'
import { openTikoraDeviceSettings, supportsTikoraDeviceSettings, type TikoraDeviceSettingsSurface } from './lib/native-device-settings'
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
    description: 'SIM, carrier, data, hotspot and tethering controls stay under Android and your carrier.',
    items: [
      { surface: 'sim_manager', title: 'SIM manager and carrier services', subtitle: 'SIM 1, SIM 2 and preferred SIM', detail: 'SIM availability, preferred SIM, carrier Wi-Fi Calling and cellular registration depend on your phone and carrier.' },
      { surface: 'mobile_data', title: 'Mobile data and data usage', subtitle: 'Usage, limits and data saver controls', detail: 'Review data use and your carrier data settings. Tikora does not change your plan or carrier limits.' },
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
      { surface: 'app_details', title: 'Tikora app permissions', subtitle: 'Camera, microphone, contacts, location and files', detail: 'Review Tikora permissions granted by Android and change them at any time.' },
    ],
  },
  {
    id: 'devices',
    title: 'Nearby and device services',
    description: 'Open related Android settings for peripherals and system tools.',
    items: [
      { surface: 'printing', title: 'Printing', subtitle: 'Print services and connected printers', detail: 'Enable print services and manage supported printers.' },
      { surface: 'notifications', title: 'Tikora app notifications', subtitle: 'System notification permission and channels', detail: 'Manage Android notification permission, lock-screen presentation and available channels.' },
    ],
  },
]

export default function DeviceConnectionsCenter({ onNotify }: { onNotify: (message: string) => void }) {
  const [busySurface, setBusySurface] = useState<TikoraDeviceSettingsSurface | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const nativeAvailable = supportsTikoraDeviceSettings()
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
      await openTikoraDeviceSettings(surface)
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
        <div><strong>Device-managed connections</strong><p>Wi-Fi, SIMs, mobile data, Airplane Mode, hotspot and carrier Wi-Fi Calling are controlled by Android, your device maker and your carrier. These buttons open the genuine system settings; Tikora does not display simulated switches.</p></div>
      </section>

      <label className="device-connections-search panel-card"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find Wi-Fi, Bluetooth, hotspot, VPN…" aria-label="Search connection settings" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
      {error && <div className="device-connections-error" role="alert">{error}</div>}

      {visibleGroups.map((group) => (
        <section className="device-connections-group panel-card" key={group.id}>
          <header><div><h2>{group.title}</h2><p>{group.description}</p></div><span>{group.items.length} controls</span></header>
          <div className="device-connections-grid">
            {group.items.map((item) => (
              <article className="device-connection-item" key={item.surface}>
                <div className="device-connection-art" aria-hidden="true">{item.surface === 'wifi' || item.surface === 'internet' ? '◉' : item.surface === 'bluetooth' ? 'ᛒ' : item.surface === 'vpn' || item.surface === 'private_dns' ? '◇' : item.surface === 'sim_manager' ? '▤' : item.surface === 'hotspot' ? '⌁' : item.surface === 'airplane' ? '✈' : item.surface === 'location' ? '⌖' : '◈'}</div>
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
        <p>Hotspot repeater or Wi-Fi extender mode, concurrent Wi-Fi/mobile-data sharing, tethering over Ethernet, SIM provisioning, Wi-Fi Calling activation and MAC/IP/router changes are not universal Android app controls. Android may expose some of them for a particular model or carrier and hide others. Tikora opens the supported system screen instead of promising an unavailable control.</p>
        <p>Bluetooth call audio is available separately inside Tikora voice and video calls when a compatible audio device is connected.</p>
      </section>
    </div>
  )
}
