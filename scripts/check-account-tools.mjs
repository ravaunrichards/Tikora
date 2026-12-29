import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const app = read('src/App.tsx')
const more = app.slice(app.indexOf('function renderMore()'), app.indexOf('function renderSettings()'))
const settings = app.slice(app.indexOf('function renderSettings()'), app.indexOf('function renderLeague()'))
const offline = read('src/OfflineVideos.tsx')
const qr = read('src/YourQrCode.tsx')
const business = read('src/BusinessTools.tsx')
const promote = read('src/TikoraPromote.tsx')
const styles = read('src/account-tools.css')
const main = read('src/main.tsx')

const menuConfiguration = app.slice(app.indexOf('const navigation:'), app.indexOf('const enigmaAvatarReference'))
assert.ok(more.includes('coinBalance.toLocaleString()'), 'More menu must preserve the wallet balance')
assert.match(more, /const featureItems: NavigationAccordionItem\[\]/, 'More menu must build its feature directory')
assert.match(more, /\.\.\.additionalMenuDestinations/, 'More menu must include account and creator tools')
assert.match(more, /const featureGroups: NavigationAccordionCategory\[\]/, 'More menu must use categorized feature groups')
assert.match(more, /featureGroups\.map\(\(category\) => \([\s\S]*?NavigationAccordion/, 'More menu must render expandable category sections')
for (const [label, screenId] of [
  ['Activity Center', 'activity-center'],
  ['Offline Videos', 'offline-videos'],
  ['Your QR Code', 'qr-code'],
  ['Business Center', 'business'],
  ['Business Suite', 'business-suite'],
  ['Tikora Studio', 'studio'],
  ['Promote', 'promote'],
  ['Settings and Privacy', 'settings'],
]) {
  assert.ok(menuConfiguration.includes("id: '" + screenId + "'"), 'Categorized More menu must expose ' + label)
}
assert.match(app, /screen === 'activity-center' && renderNotifications\('Activity Center'\)/, 'Activity Center must reuse the existing notification center')
assert.match(app, /screen === 'studio' && renderStudio\(\)/, 'Tikora Studio must reuse the existing creator studio')
assert.match(app, /screen === 'business' && <BusinessAccount \/>/, 'Business route must use the business profile component')
assert.match(business, /<h1>Business Center<\/h1>/, 'Business Center route must display the requested page title')
assert.match(app, /screen === 'business-suite' && renderBusinessSuite\(\)/, 'Business Suite route must be wired')
assert.match(app, /screen === 'promote' && renderPromote\(\)/, 'Promote route must be wired')
assert.match(app, /tikora\.privacy\.profilePrivate/, 'Private profile preference must persist locally')
assert.match(app, /tikora\.privacy\.activityStatus/, 'Activity status preference must persist locally')
assert.match(app, /tikora\.privacy\.directMessages/, 'Direct message preference must persist locally')
assert.match(app, /tikora\.privacy\.pushNotifications/, 'Notification preference must persist locally')
assert.match(offline, /indexedDB\.open\(DATABASE_NAME/, 'Offline videos must use IndexedDB')
assert.match(offline, /MAX_VIDEO_BYTES/, 'Offline saves must have a storage-size guard')
assert.match(offline, /createObjectURL\(record\.blob\)/, 'Saved videos must have playback URLs')
assert.match(qr, /QRCode\.toDataURL\(profileUrl/, 'QR code must encode the Tikora profile URL')
assert.match(qr, /QRCode\.toDataURL\(profileUrl/, 'A scanned creator QR must encode the creator profile URL')
assert.match(app, /get\('profile'\)/, 'A scanned creator QR must resolve its profile query parameter')
assert.match(app, /openCreatorProfile\(linkedUsername, true\)/, 'A scanned creator QR must open the matching public creator profile')
assert.match(qr, /download=|downloadQrCode/, 'QR code download action must exist')
assert.match(business, /not yet published, searchable or synchronized/i, 'business profile must disclose local-only status')
assert.match(business, /export \{ Promote \} from '\.\/TikoraPromote'/, 'Business Center must route Promote to the integrated feature')
assert.match(promote, /Campaign delivery is not active until approved and connected to an authorized provider/i, 'campaign approval must not imply provider delivery')
assert.match(promote, /Dedicated Promotion Coin checkout packages are not activated yet/i, 'Promote must not claim checkout is active before payment integration')
assert.match(business, /grossGiftCoins/, 'Business Suite must use the existing gift ledger rather than duplicate it')
assert.match(styles, /\.account-tool-grid/, 'account tool menu styles must be loaded')
assert.match(main, /import '\.\/account-tools\.css'/, 'account tool styles must be imported')

console.log('Verified Balance, Personal Tools, Business tools, existing Studio reuse, local-only account settings, offline IndexedDB, profile QR, and promotion campaign and checkout safeguards.')
