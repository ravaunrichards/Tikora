import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const app = read('src/App.tsx');
const recharge = read('src/WalletTopUp.tsx');
const icon = read('src/TikoraIcon3D.tsx');
const styles = read('src/styles.css');
const host = read('recharge/index.html');
const api = read('src/lib/api.ts');
const seed = read('supabase/migrations/075_Seed_TikTok_Style_Coin_Packages.sql');
const packageJson = JSON.parse(read('package.json'));

const checks = [
  ['Tikora has a named coin icon in its shared 3D library', /name: 'coin', label: 'Tikora Coin'/.test(icon) && /\\| 'coin' \\| 'wallet'/.test(icon)],
  ['coin artwork uses Tikora three-bar identity in metallic gold', /coin:/.test(icon) && /12\\.8 25\\.2 16\\.2 10\\.8/.test(icon) && /stroke="#ffe6a1"/.test(icon) && !/tiktok/i.test(icon)],
  ['full-page and LIVE mini presentations use the same recharge component', /presentation\\?: 'modal' \\| 'full' \\| 'mini'/.test(recharge) && /presentation="full"/.test(app) && /presentation="mini"/.test(app)],
  ['full-page Recharge is registered and opened from Tikora navigation', /screen === 'recharge'/.test(app) && /onClick=\\{openRechargePage\\}/.test(app)],
  ['full-page Recharge stays focused and opens transaction history only from its separate reference-style link', !/rechargeTab|recharge-profile-tab|wallet transaction ledger|wallet-web-savings/.test(recharge) && /View transaction history/.test(recharge) && /showHistory && isFullPage/.test(recharge)],
  ['account row supports both signed-in identity and sign-in entry', /recharge-account-strip/.test(recharge) && /onClick=\\{onAuthRequired\\}/.test(recharge)],
  ['coin packages load for the public recharge catalogue without requiring a signed-in user', /if \\(!open \\|\\| !supabase\\) return;/.test(recharge) && /v1\\/commerce\\/coin-packages/.test(recharge)],
  ['custom amount is offered as a selectable package tile only when enabled', /wallet-package-custom/.test(recharge) && /topUpSettings\\?\\.custom_enabled/.test(recharge) && /wallet-custom-purchase/.test(recharge)],
  ['payment method selection supports the existing PayPal and secure card checkout', /recharge-payment-methods/.test(recharge) && /paymentMethod === 'paypal'/.test(recharge) && /paymentMethod === 'card'/.test(recharge) && /CardFields\\(/.test(recharge)],
  ['both payment paths present a single Recharge action', /checkoutBusy \\? 'Please wait…' : 'Recharge'/.test(recharge)],
  ['existing package ladder remains unchanged', ['30, 0.31', '350, 3.65', '700, 7.25', '1400, 14.49', '3500, 36.20', '7000, 72.39', '17500, 180.99'].every(value => seed.includes(value))],
  ['the standalone Recharge host hands off to the canonical Tikora app route', /window\\.location\\.replace/.test(host) && /tikora-main\\.onrender\\.com\\/\\?tikoraFeature=recharge/.test(host)],
  ['opening Recharge during an active LIVE room uses the mini overlay', /if \\(activeRoom\\) \\{ setWalletOpen\\(true\\); return \\}/.test(app) && /presentation="mini"/.test(app) && /openRechargeMini/.test(app)],
  ['mini checkout opens provider approval separately so the LIVE session stays mounted', /window\\.open\\('about:blank', '_blank'\\)/.test(recharge) && /checkoutWindow\\.location\\.assign\\(approvalUrl\\.toString\\(\\)\\)/.test(recharge) && /Secure checkout opened in a separate tab/.test(recharge)],
  ['full page uses the supplied light recharge reference styling and compact package grid', /background:#f5f5f5/.test(styles) && /#fe2c55/.test(styles) && /repeat\\(4,minmax\\(0,1fr\\)\\)/.test(styles)],
  ['LIVE mini is compact, responsive and keeps the underlying room visible', /wallet-live-backdrop/.test(styles) && /wallet-modal-mini/.test(styles) && /max-height:min\\(78dvh/.test(styles)],
  ['payment flow still uses Tikora hosted checkout and platform billing safety', /\\/v1\\/commerce\\/checkout\\/orders/.test(recharge) && /nativeStoreBillingRequired/.test(recharge)],
  ['Recharge regression check remains available as an npm script', packageJson.scripts['check:recharge-experience'] === 'node scripts/check-recharge-experience.mjs'],
];

let failed = false;
for (const [label, passed] of checks) {
  if (passed) console.log('PASS ' + label);
  else { failed = true; console.error('FAIL ' + label); }
}
assert.equal(failed, false, 'One or more Tikora Recharge experience checks failed.');
console.log('Verified ' + checks.length + ' Tikora Recharge layout, routing, package, payment and LIVE-continuity invariants.');
