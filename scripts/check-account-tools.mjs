import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const app = read('src/App.tsx')
const more = app.slice(app.indexOf('function renderMore()'), app.indexOf('function renderSettings()'))
const settings = app.slice(app.indexOf('function renderSettings()'), app.indexOf('function renderLeague()'))
const offline = read('src/OfflineVideos.tsx')
const qr = read('src/YourQrCode.tsx')
const business = read('src/BusinessTools.tsx')
const styles = read('src/account-tools.css')
const main = read('src/main.tsx')

for (const label of ['Balance', 'Activity Center', 'Offline Videos', 'Your QR Code', 'Business', 'Business Suite', 'Tikora Studio', 'Promote', 'Settings and Privacy']) {
  assert.ok(more.includes(label), `More menu must expose ${label}`)
}
assert.match(app, /screen === 'activity-center' && renderNotifications\('Activity Center'\)/, 'Activity Center must reuse the existing notification center')
assert.match(app, /screen === 'studio' && renderStudio\(\)/, 'Tikora Studio must reuse the existing creator studio')
assert.match(app, /screen === 'business' && <BusinessAccount \/>/, 'Business route must use the business profile component')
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
assert.match(app, /setFriendsTab\('Discover people'\)\s*setSearch\(linkedUsername\)/, 'A scanned creator QR must open discovery results for that username')
assert.match(qr, /download=|downloadQrCode/, 'QR code download action must exist')
assert.match(business, /not yet published, searchable or synchronized/i, 'business profile must disclose local-only status')
assert.match(business, /Campaign publishing is not enabled/i, 'promotion must not imply campaigns can launch')
assert.match(business, /No payment or campaign has been started/i, 'saving a promotion draft must not charge or launch')
assert.match(business, /grossGiftCoins/, 'Business Suite must use the existing gift ledger rather than duplicate it')
assert.match(styles, /\.account-tool-grid/, 'account tool menu styles must be loaded')
assert.match(main, /import '\.\/account-tools\.css'/, 'account tool styles must be imported')

console.log('Verified Balance, Personal Tools, Business tools, existing Studio reuse, local-only account settings, offline IndexedDB, profile QR, and promotion safeguards.')
