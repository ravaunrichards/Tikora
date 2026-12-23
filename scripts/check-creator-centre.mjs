import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const centre = read('src/AccountCenter.tsx')
const app = read('src/App.tsx')
const styles = read('src/account-center.css')
const payments = read('docs/PAYMENTS.md')

assert.match(centre, /export function MonetizationCenter/, 'Creator Centre component must exist')
assert.match(centre, /get_tikora_video_gift_summary/, 'Video gift activity must use the existing aggregate RPC')
assert.match(centre, /liveGiftCoins \+ videoGiftCoins/, 'Gross gift activity must combine existing LIVE and video gift totals')
assert.match(centre, /not creator cash earnings/i, 'Gift coin totals must not be represented as cash')
assert.match(centre, /onOpenStudio/, 'Creator Centre must link to the existing publishing workspace')
assert.match(centre, /onOpenFanClub/, 'Creator Centre must link to the existing Fan Club')
assert.match(centre, /Paid subscriptions[\s\S]*Not enabled/, 'Paid subscriptions must remain explicitly unavailable')
assert.match(centre, /Advertising share[\s\S]*Not enabled/, 'Advertising settlement must remain explicitly unavailable')
assert.match(centre, /Brand partnerships[\s\S]*Not enabled/, 'Brand settlement must remain explicitly unavailable')
assert.match(centre, /Cash payouts[\s\S]*Not enabled/, 'Cash payouts must remain explicitly unavailable')
assert.match(app, /onOpenStudio=\{\(\) => setScreen\('studio'\)\}/, 'Creator Centre must open existing Studio screen')
assert.match(styles, /\.creator-centre-programmes/, 'Programme availability must have responsive styling')
assert.match(payments, /conversion of gift coins into cash, payouts/, 'Payment documentation must retain the no-conversion boundary')

console.log('Verified Creator Centre dashboard, existing gift reporting, Studio/Fan Club navigation and truthful monetisation availability disclosures.')
