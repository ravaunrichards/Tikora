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
const seed = read('supabase/migrations/075_Seed_TikTok_Style_Coin_Packages.sql');
const packageJson = JSON.parse(read('package.json'));

const checks = [
  ['Tikora has a named coin icon in its shared 3D library', icon.includes("name: 'coin', label: 'Tikora Coin'") && icon.includes("| 'coin' | 'wallet'")],
  ['coin artwork uses Tikora three-bar identity in metallic gold', icon.includes('coin:') && icon.includes('12.8 25.2 16.2 10.8') && icon.includes('stroke="#ffe6a1"') && !icon.toLowerCase().includes('tiktok')],
  ['full-page and LIVE mini presentations use the same recharge component', recharge.includes("presentation?: 'modal' | 'full' | 'mini'") && app.includes('presentation="full"') && app.includes('presentation="mini"')],
  ['full-page Recharge is registered and opened from Tikora navigation', app.includes("screen === 'recharge'") && app.includes('onClick={openRechargePage}')],
  ['full-page Recharge stays focused and opens transaction history only from its separate reference-style link', !recharge.includes('rechargeTab') && !recharge.includes('recharge-profile-tab') && !recharge.includes('wallet-web-savings') && recharge.includes('View transaction history') && recharge.includes('showHistory && isFullPage')],
  ['account row supports both signed-in identity and sign-in entry', recharge.includes('recharge-account-strip') && recharge.includes('onClick={onAuthRequired}')],
  ['coin packages load for the public recharge catalogue without requiring a signed-in user', recharge.includes('if (!open || !supabase) return;') && recharge.includes('/v1/commerce/coin-packages')],
  ['custom amount is offered as a selectable package tile only when enabled', recharge.includes('wallet-package-custom') && recharge.includes('topUpSettings?.custom_enabled') && recharge.includes('wallet-custom-purchase')],
  ['payment method selection supports the existing PayPal and secure card checkout', recharge.includes('recharge-payment-methods') && recharge.includes("paymentMethod === 'paypal'") && recharge.includes("paymentMethod === 'card'") && recharge.includes('CardFields(')],
  ['both payment paths present a single Recharge action', recharge.includes("checkoutBusy ? 'Please wait…' : 'Recharge'")],
  ['existing package ladder remains unchanged', ['30, 0.31', '350, 3.65', '700, 7.25', '1400, 14.49', '3500, 36.20', '7000, 72.39', '17500, 180.99'].every(value => seed.includes(value))],
  ['the standalone Recharge host hands off to the canonical Tikora app route', host.includes('window.location.replace') && host.includes('tikora-main.onrender.com/?tikoraFeature=recharge')],
  ['opening Recharge during an active LIVE room uses the mini overlay', app.includes('if (activeRoom) { setWalletOpen(true); return }') && app.includes('presentation="mini"') && app.includes('openRechargeMini')],
  ['mini checkout opens provider approval separately so the LIVE session stays mounted', recharge.includes("window.open('about:blank', '_blank')") && recharge.includes('checkoutWindow.location.assign(approvalUrl.toString())') && recharge.includes('Secure checkout opened in a separate tab')],
  ['full page uses the supplied light recharge reference styling and compact package grid', styles.includes('background:#f5f5f5') && styles.includes('#fe2c55') && styles.includes('repeat(4,minmax(0,1fr))')],
  ['LIVE mini is compact, responsive and keeps the underlying room visible', styles.includes('wallet-live-backdrop') && styles.includes('wallet-modal-mini') && styles.includes('max-height:min(78dvh')],
  ['payment flow still uses Tikora hosted checkout and platform billing safety', recharge.includes('/v1/commerce/checkout/orders') && recharge.includes('nativeStoreBillingRequired')],
  ['Recharge regression check remains available as an npm script', packageJson.scripts['check:recharge-experience'] === 'node scripts/check-recharge-experience.mjs'],
];

let failed = false;
for (const [label, passed] of checks) {
  if (passed) console.log('PASS ' + label);
  else { failed = true; console.error('FAIL ' + label); }
}
assert.equal(failed, false, 'One or more Tikora Recharge experience checks failed.');
console.log('Verified ' + checks.length + ' Tikora Recharge layout, routing, package, payment and LIVE-continuity invariants.');
