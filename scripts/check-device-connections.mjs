import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const native = read('android-native/TikoraDeviceSettingsPlugin.kt')
const bridge = read('src/lib/native-device-settings.ts')
const component = read('src/DeviceConnectionsCenter.tsx')
const app = read('src/App.tsx')
const registry = read('src/modules/registry.ts')
const prepare = read('scripts/prepare-android.mjs')

const surfaces = [
  'wifi', 'internet', 'bluetooth', 'airplane', 'sim_manager', 'mobile_data',
  'hotspot', 'ethernet', 'vpn', 'private_dns', 'printing', 'connected_devices',
  'location', 'display', 'sound', 'headphone_safety', 'battery', 'battery_usage',
  'security', 'emergency_sos', 'captioning', 'accessibility', 'date_time',
  'language', 'notifications', 'app_details', 'apps', 'data_roaming',
  'network_selection', 'my_number', 'wifi_calling', 'mobile_network',
  'carrier_services', 'sim_pin', 'esim', 'home',
]
const checks = [
  ['Android settings bridge exposes an allow-listed surface type', surfaces.every((surface) => bridge.includes("'" + surface + "'"))],
  ['native plugin maps all exposed settings surfaces to Android intents', surfaces.every((surface) => native.includes('"' + surface + '"'))],
  ['Wi-Fi, Internet and Bluetooth use Android panels where supported', /Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.Q/.test(native) && /android\.settings\.panel\.action\.WIFI/.test(native) && /android\.settings\.panel\.action\.INTERNET_CONNECTIVITY/.test(native) && /android\.settings\.panel\.action\.BLUETOOTH/.test(native)],
  ['Airplane mode, SIM, data, roaming, network selection, eSIM, hotspot, VPN and Private DNS are handed to system settings', /android\.settings\.AIRPLANE_MODE_SETTINGS/.test(native) && /android\.settings\.NETWORK_OPERATOR_SETTINGS/.test(native) && /android\.settings\.DATA_USAGE_SETTINGS/.test(native) && /android\.settings\.DATA_ROAMING_SETTINGS/.test(native) && /android\.settings\.MANAGE_ALL_SIM_PROFILES_SETTINGS/.test(native) && /android\.settings\.TETHER_SETTINGS/.test(native) && /android\.settings\.VPN_SETTINGS/.test(native) && /android\.settings\.PRIVATE_DNS_SETTINGS/.test(native)],
  ['device settings bridge rejects arbitrary or unknown surface requests', /settingsIntent\(surface: String\)/.test(native) && /else -> null/.test(native) && /Choose a device settings section/.test(native)],
  ['settings are opened through the Android activity and report system delegation', /getActivity\(\)\.startActivity\(target\)/.test(native) && /delegatedToAndroid/.test(native)],
  ['native settings plugin is copied and registered in Android builds', /TikoraDeviceSettingsPlugin\.kt/.test(prepare) && /registerPlugin\(TikoraDeviceSettingsPlugin\.class\)/.test(prepare)],
  ['Connections screen is registered and reachable from More and Personal Tools', /screens:\s*\[[^\]]*"connections"/.test(read("src/modules/registry.ts")) && /screen === 'connections' && <DeviceConnectionsCenter/.test(app) && /id: 'connections', icon: 'settings', label: 'Connections'/.test(app) && /screenIds: \[[^\]]*'connections'[^\]]*\]/.test(app) && /const selectFeature = \(id: string\) =>[\s\S]*?else setScreen\(id as Screen\)/.test(app) && /onSelect=\{selectFeature\}/.test(app)],
  ['Connections screen covers Wi-Fi, Bluetooth, SIM, Airplane mode and tethering', /title: 'Wi-Fi'/.test(component) && /title: 'Bluetooth'/.test(component) && /title: 'SIM manager and carrier services'/.test(component) && /title: 'Airplane mode'/.test(component) && /title: 'Mobile hotspot and tethering'/.test(component)],
  ['Connections screen includes VPN, Private DNS, Ethernet, printing and connected devices', /title: 'VPN'/.test(component) && /title: 'Private DNS'/.test(component) && /title: 'Ethernet'/.test(component) && /title: 'Printing'/.test(component) && /title: 'Connected devices'/.test(component)],
  ['web builds do not show fake system toggles as functional controls', /supportsTikoraDeviceSettings/.test(component) && /Android app required/.test(component) && /does not display simulated switches/.test(component)],
  ['hotspot repeater and carrier capabilities are described as device-dependent', /repeater\/Wi-Fi extender mode/.test(component) && /carrier/.test(component)],
  ['battery snapshot returns platform telemetry without implying a lifespan percentage', /fun getBatteryStatus\(call: PluginCall\)/.test(native) && /healthCondition/.test(native) && /not a battery health\/wear percentage/.test(component)],
  ['mobile settings include roaming, selection, phone number, Wi-Fi calling, SIM PIN and eSIM', /title: 'Mobile data roaming'/.test(component) && /title: 'Network selection'/.test(component) && /title: 'My number and device information'/.test(component) && /title: 'Wi-Fi calling'/.test(component) && /title: 'SIM PIN'/.test(component) && /title: 'Add or manage eSIM'/.test(component)],
  ['captioning and emergency safety controls are delegated to Android settings', (/Settings\.ACTION_CAPTIONING_SETTINGS/.test(native) || /android\.settings\.CAPTIONING_SETTINGS/.test(native)) && /android\.settings\.SAFETY_CENTER/.test(native) && /title: 'Safety and Emergency'/.test(component)],
  ['APN and Home selection use the matching Android Settings destinations', /android\.settings\.APN_SETTINGS/.test(native) && /android\.settings\.HOME_SETTINGS/.test(native)],
  ['battery history opens general Android Settings rather than only Battery Saver', /"battery", "battery_usage" -> Intent\(Settings\.ACTION_SETTINGS\)/.test(native) && !/battery_usage" -> Intent\(Settings\.ACTION_BATTERY_SAVER_SETTINGS\)/.test(native)],
]

let failed = false
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label)
  if (!passed) failed = true
}
if (failed) process.exit(1)
console.log('Verified ' + checks.length + ' Tikora device Connections integration checks.')
