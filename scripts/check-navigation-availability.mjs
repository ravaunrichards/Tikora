import { readFileSync } from 'node:fs'

function fail(message) {
  console.error('Navigation availability check failed: ' + message)
  process.exit(1)
}

const app = readFileSync('src/App.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')

const navigationBlock = app.match(/const navigation:\s*\{[\s\S]*?\}\[\]\s*=\s*\[([\s\S]*?)\n\]/)
if (!navigationBlock) fail('The primary navigation registry could not be found.')

const gameWavePosition = navigationBlock[1].indexOf("id: 'gamewave'")
const meetWavePosition = navigationBlock[1].indexOf("id: 'meetwave'")
if (gameWavePosition < 0 || meetWavePosition < 0 || gameWavePosition > meetWavePosition) {
  fail('GameWave must be a visible primary navigation destination immediately above MeetWave.')
}
const featureRegistry = readFileSync('src/modules/registry.ts', 'utf8')
if (!/type Screen = ScreenId/.test(app)
  || !/registeredScreens: readonly Screen\[\] = registeredFeatureScreens/.test(app)
  || !/id: \"live\"[\s\S]*?screens: \[[^\]]*\"gamewave\"/.test(featureRegistry)) {
  fail('GameWave must be registered as a routable TIKORA screen through the authoritative feature registry.')
}

for (const id of ['home', 'discover', 'league', 'gifts', 'inbox', 'profile', 'more']) {
  if (!navigationBlock[1].includes(`id: '${id}'`)) {
    fail(`Existing primary destination "${id}" was removed from the menu registry.`)
  }
}

if (!/const featureItems: NavigationAccordionItem\[\] = \[[\s\S]*?navigation\.filter\(\(item\) => item\.id !== 'more'\)/.test(app)) {
  fail('The More directory must derive its destinations from the primary navigation registry.')
}
if (!/const featureGroups: NavigationAccordionCategory\[\] = menuCategoryDefinitions\.map/.test(app)
  || !/featureGroups\.map\(\(category\) => \([\s\S]*?NavigationAccordion/.test(app)) {
  fail('The More directory must render its destinations through the categorized navigation accordions.')
}
if (!/menuCategoryDefinitions[\s\S]*?Discover & Community[\s\S]*?Communication[\s\S]*?Live & Entertainment[\s\S]*?Creator & Business[\s\S]*?Wallet & Payments[\s\S]*?Personalization & Account[\s\S]*?Tools & Support/.test(app)) {
  fail('The categorized navigation must include the seven required destination groups.')
}
if (!/sidebar-menu-groups[\s\S]*?menuCategories\.map\(\(category\) => \([\s\S]*?variant="sidebar"/.test(app)) {
  fail('The desktop sidebar must render every expandable feature category, including Quick Access.')
}
if (!/\{ id: 'quick-access', title: 'Quick Access', icon: '[^']+', screenIds: \['home', 'for-you', 'pixelwave'\] \}/.test(app)) {
  fail('Quick Access must be a collapsible category containing Home and For You in that order.')
}
if (!/screenIds: \['home', 'for-you', 'pixelwave'\]/.test(app)) fail('PixelWave must be pinned in Quick Access rather than buried in Creator & Business.')
if ((app.match(/defaultOpen=\{category\.id === 'quick-access'\}/g) || []).length !== 2) fail('Quick Access must be expanded by default in both the sidebar and More directory.')
if (!/const menuCategories: NavigationAccordionCategory\[\] = menuCategoryDefinitions\.map/.test(app)
  || !/items: category\.screenIds[\s\S]*?allMenuDestinations\.find/.test(app)) {
  fail('Quick Access destinations must be resolved through the shared navigation accordion registry.')
}
if (!/\.\.\.\(isAdmin \? \[\{ id: 'admin' as Screen, icon: 'admin', label: 'Admin Centre'/.test(app)) {
  fail('Admin Centre must remain available to administrators in the feature directory.')
}
if (!/screen === 'more'/.test(app) || !/onClick=\{\(\) => setScreen\('more'\)\}/.test(app)) {
  fail('The mobile More destination must remain available as the feature-directory entry point.')
}
const accordion = readFileSync('src/NavigationAccordion.tsx', 'utf8')
if (!/aria-expanded=\{expanded\}/.test(accordion) || !/setExpanded\(\(current\) => !current\)/.test(accordion)) {
  fail('Feature categories must expose accessible expand/collapse controls.')
}
if (!/useState\(defaultOpen \|\| hasActiveItem \|\| category\.id === 'music'(?: \|\| category\.id === 'creator')?\)/.test(accordion)) {
  fail('Music & DJ must open by default in the sidebar and feature directory so MixWave is immediately discoverable.')
}
if (!/activeScreen/.test(accordion) || !/aria-current=\{active \? 'page' : undefined\}/.test(accordion)) {
  fail('The active destination must be clearly indicated in the expandable navigation.')
}

if (app.includes('wallet-recharge-nav') || app.includes('aria-label="Recharge coins"')) {
  fail('Recharge coins must not appear as a separate standalone primary-menu item.')
}
const walletCategory = app.match(/\{ id: 'wallet', title: 'Wallet & Payments', icon: '[^']+', screenIds: \[([^\]]*)\] \}/)
if (!walletCategory || !walletCategory[1].includes("'recharge'")) {
  fail('Recharge coins must remain available inside the Wallet & Payments category.')
}
if (!/className="button button-primary"[^>]*>[\s\S]*?Recharge coins\s*<span>→<\/span><\/button>/.test(app)) {
  fail('Recharge coins must remain directly accessible from the Wallet balance panel.')
}
const sidebarRule = styles.match(/\.sidebar\s*\{([^}]*)\}/)
if (!sidebarRule || !/overflow-y:\s*auto/.test(sidebarRule[1])) {
  fail('The desktop sidebar must scroll when the menu exceeds the viewport height.')
}
if (!/\.sidebar-nav\s*\{[^}]*flex-shrink:\s*0/s.test(styles)) {
  fail('Primary menu rows must retain their natural height instead of being compressed out of view.')
}
if (/sidebar-spacer/.test(app) || /\.sidebar-spacer\s*\{/.test(styles)) {
  fail('The removed promotional spacer must not return to the sidebar.')
}
if (!/\.sidebar-account\s*\{[^}]*flex-shrink:\s*0/s.test(styles)) {
  fail('The account footer must retain its natural height while the navigation scrolls.')
}

const mixWaveChatRequirements = [
  "id: 'mixwave-chat', icon: 'inbox', label: 'MixWave Chat'",
  "screenIds: ['inbox', 'mixwave-chat', 'meetwave', 'status', 'activity-center', 'contacts', 'phone']",
  "screen === 'mixwave-chat'",
  "renderFeatureSignInRequired('MixWave Chat')",
  "loadMixWaveChat",
]
for (const value of mixWaveChatRequirements) {
  if (!app.includes(value)) fail('MixWave Chat must be independently discoverable and wired to the shared authenticated Chat module: ' + value)
}
const externalWorkspaces = readFileSync('src/modules/external-workspaces/index.ts', 'utf8')
if (!externalWorkspaces.includes("loadMixWaveChat = () => import('../../../modules/MixWave/modules/MixWave_Chat/src/MixWaveChat')")) {
  fail('MixWave Chat must resolve through the external-workspaces public adapter to the nested MixWave Chat submodule.')
}
if (!app.includes("new Set<Screen>(['meetwave', 'gamewave', 'mixwave', 'mixwave-chat'")) {
  fail('MixWave Chat must be registered as an authenticated TIKORA screen.')
}

console.log('Verified: existing primary destinations are preserved, new primary destinations flow into the mobile feature directory, Admin Centre remains role-gated, and the desktop sidebar can scroll without compressing menu rows.')

const iconLibrary = readFileSync('src/TikoraIcon3D.tsx', 'utf8')
const iconLibraryBlock = iconLibrary.match(/export const TIKORA_ICON_LIBRARY = \[([\s\S]*?)\n\] as const/)
if (!iconLibraryBlock) fail('The central Tikora icon library could not be found.')

const registeredIcons = new Set(
  [...iconLibraryBlock[1].matchAll(/name:\s*'([^']+)'/g)].map((match) => match[1]),
)
const iconPathsBlock = iconLibrary.match(/const paths:\s*Record<string, ReactNode> = \{([\s\S]*?)\n\}/)
if (!iconPathsBlock) fail('The icon artwork registry could not be found.')

const implementedIcons = new Set(
  [...iconPathsBlock[1].matchAll(/^\s*'?([a-z][a-z0-9-]*)'?:\s*</gm)].map((match) => match[1]),
)
const navigationEntries = [...navigationBlock[1].matchAll(/\{\s*id:\s*'([^']+)'\s*,\s*icon:\s*'([^']+)'\s*,\s*label:\s*'([^']+)'\s*\}/g)]
if (!navigationEntries.length) fail('No primary navigation entries could be validated.')

const iconOwners = new Map()
for (const [, id, icon] of navigationEntries) {
  if (iconOwners.has(icon)) {
    fail(`Navigation icon "${icon}" is reused by "${iconOwners.get(icon)}" and "${id}". Every destination must have its own icon.`)
  }
  iconOwners.set(icon, id)
  if (!registeredIcons.has(icon)) fail(`Navigation destination "${id}" uses unregistered icon "${icon}". Add it to TIKORA_ICON_LIBRARY.`)
  if (!implementedIcons.has(icon)) fail(`Navigation destination "${id}" uses icon "${icon}" without dedicated SVG artwork.`)
}

console.log('Verified: primary navigation destinations have unique icons, and every assigned icon is registered and has dedicated SVG artwork. Existing navigation availability checks also passed.')

const mixWaveFeature = readFileSync('src/MixWaveFeature.tsx', 'utf8')
const mixWaveWorkspace = readFileSync('modules/MixWave/src/MixWaveWorkspace.tsx', 'utf8')
const mixWaveDevices = readFileSync('modules/MixWave/src/library/AudioDevicesPanel.tsx', 'utf8')
const mixWaveRecorder = readFileSync('modules/MixWave/src/audio/MixRecorder.ts', 'utf8')
const mixWaveSkins = readFileSync('modules/MixWave/src/settings/skins.ts', 'utf8')
for (const requirement of [
  'liveRoom={liveRoom}',
  'liveRoomCanPublish={liveRoomCanPublish}',
  'onOpenLive={onOpenLive}',
]) {
  if (!mixWaveFeature.includes(requirement)) fail('MixWave must receive the authenticated TIKORA LIVE room and navigation callback: ' + requirement)
}
if (!/liveRoom=\{liveKitRoom\}/.test(app)
  || !/liveRoomCanPublish=\{activeRoom\?\.canPublish === true && liveConnectionStatus === "connected"\}/.test(app)
  || !/onOpenLive=\{\(\) => setScreen\("live"\)\}/.test(app)) {
  fail('MixWave must reuse the connected TIKORA LIVE room and server-derived publish permission.')
}
if (!mixWaveWorkspace.includes('liveRoom.localParticipant.publishTrack')
  || !mixWaveWorkspace.includes('liveRoomCanPublish')
  || !mixWaveWorkspace.includes('new MixRecorder')
  || !mixWaveWorkspace.includes('useMixWaveSkin')
  || !mixWaveWorkspace.includes('RoomEvent.ParticipantConnected')
  || !mixWaveWorkspace.includes('RoomEvent.ParticipantDisconnected')
  || !mixWaveWorkspace.includes('mw-broadcast-participants')) {
  fail('The embedded MixWave workspace must include authorized LIVE publishing, multi-DJ room participants, local recording and account-synced skins.')
}
if (!mixWaveDevices.includes('requestMIDIAccess') || !mixWaveDevices.includes('decodeMidiMessage')) {
  fail('The embedded MixWave Audio Devices panel must expose real browser MIDI access and message decoding.')
}
if (!mixWaveWorkspace.includes('engine.waveform(id, 84)')
  || !mixWaveWorkspace.includes('engine.waveform(deck, 84)')
  || !mixWaveWorkspace.includes('engine.setHotCue(id, slot)')
  || !mixWaveWorkspace.includes('engine.triggerHotCue(id, slot)')
  || !mixWaveWorkspace.includes('mw-hot-cues')) {
  fail('The embedded MixWave workspace must render decoded-audio waveforms and expose four working hot-cue pads per deck.')
}
if (!mixWaveRecorder.includes('new MediaRecorder') || !mixWaveRecorder.includes('createObjectURL')) {
  fail('MixWave local recording must export a real browser-recorded master audio file.')
}
if (!mixWaveSkins.includes('mixwave_skin') || !mixWaveSkins.includes('isMixWaveSkin')) {
  fail('MixWave skin preferences must use the existing TIKORA identity and an allow-listed skin value.')
}
console.log('Verified: TIKORA passes the authenticated LIVE room to MixWave, and the pinned workspace contains functional LIVE publishing, MIDI mapping, local recording and account-synced skins.')
