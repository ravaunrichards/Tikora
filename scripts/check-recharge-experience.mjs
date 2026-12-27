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
  ['Tikora has a named coin icon in its shared 3D library', /name: 'coin', label: 'Tikora Coin'/.test(icon) && /\| 'coin' \| 'wallet'/.test(icon)],
  ['coin artwork uses the exact TIKORA source symbol inside the existing metallic-gold coin, without a third-party logo', /coin:/.test(icon) && icon.includes('image href="/assets/brand/tikora-symbol.png"') && icon.includes('fill="var(--icon-gold)"') && !icon.includes('M12.8 25.2') && !/tiktok/i.test(icon)],
  ['Recharge full page and LIVE mini view share the existing WalletTopUp component', /presentation\?: 'modal' \| 'full' \| 'mini'/.test(recharge) && /screen === 'recharge' && \([\s\S]*?<WalletTopUp/.test(app) && /presentation="full"/.test(app) && /presentation="mini"/.test(app)],
  ['full Recharge page includes Coins and Profile sections', /rechargeTab === 'Coins'/.test(recharge) && /rechargeTab === 'Profile'/.test(recharge) && /Get coins/.test(recharge)],
  ['Profile section includes Invite & get rewards and a copy-code action', /Invite &amp; get rewards/.test(recharge) && /Copy code/.test(recharge) && /navigator\.clipboard\.writeText\(effectiveInviteCode\)/.test(recharge)],
  ['referral rewards are not falsely described as active before server tracking exists', /Referral reward tracking will activate when Tikora's invitation programme is enabled/.test(recharge)],
  ['all package amounts and custom settings remain sourced from the existing commerce catalogue', /v1\/commerce\/coin-packages/.test(recharge) && /wallet_topup_settings/.test(recharge) && /wallet_topup_packages/.test(api)],
  ['existing coin package ladder remains unchanged in the current seed migration', ['30, 0.31', '350, 3.65', '700, 7.25', '1400, 14.49', '3500, 36.20', '7000, 72.39', '17500, 180.99'].every(value => seed.includes(value))],
  ['Recharge in the app menu opens the full-page route', /id: 'recharge'|\| 'recharge'/.test(app) && /onClick=\{openRechargePage\}/.test(app) && /screen === 'recharge'/.test(app)],
  ['standalone Recharge host hands off to the canonical first-party app route', /window\.location\.replace/.test(host) && /new URL\('https:\/\/tikora-main\.onrender\.com\/'\)/.test(host) && /destination\.searchParams\.set\('tikoraFeature', 'recharge'\)/.test(host) && /tikora-recharge\.onrender\.com/.test(host) && !/iframe|supabase|PAYPAL_CLIENT_SECRET/i.test(host)],
  ['external Recharge host route is recognized and removed from the address after routing', /searchParams\.get\('tikoraFeature'\)/.test(app) && /return requestedFeature as Screen/.test(app)],
  ['opening Recharge during LIVE keeps the mini presentation active', /if \(activeRoom\) \{ setWalletOpen\(true\); return \}/.test(app) && /presentation="mini"/.test(app)],
  ['LIVE room controls expose a dedicated Recharge entry point', /room-control-recharge/.test(app) && /onClick=\{openRechargeMini\}/.test(app)],
  ['mini checkout uses a separate provider tab and releases the LIVE panel after launch', /window\.open\('about:blank', '_blank'\)/.test(recharge) && /checkoutWindow\.location\.assign\(approvalUrl\.toString\(\)\)/.test(recharge) && /setCheckoutMessage\('Secure checkout opened in a separate tab/.test(recharge) && /setCheckoutBusy\(false\)/.test(recharge)],
  ['LIVE mini hides long transaction and recharge history sections', /\{!isMini && <>[\s\S]*?wallet-history-title/.test(recharge) && /wallet-modal-mini \.wallet-history\{display:none\}/.test(styles)],
  ['full-page and LIVE mini layouts have responsive and safe-area styling', /recharge-page-shell/.test(styles) && /wallet-live-backdrop/.test(styles) && /env\(safe-area-inset-bottom\)/.test(styles) && /max-width:360px/.test(styles)],
  ['sign-in is reachable when Recharge opens without an authenticated account', /onAuthRequired\?: \(\) => void/.test(recharge) && /onClick=\{onAuthRequired\}/.test(recharge) && /onAuthRequired=\{\(\) => openAuth\('Sign in'\)\}/.test(app)],
  ['PayPal wallet checkout uses a dedicated PayPal approval redirect and stays separate from direct card processing', /\/v1\/commerce\/checkout\/orders/.test(recharge) && /checkoutMode: 'redirect'/.test(recharge) && /approvalUrl/.test(recharge) && /www\.paypal\.com/.test(recharge) && /window\.location\.assign\(approvalUrl\.toString\(\)\)/.test(recharge) && /Continue with PayPal/.test(recharge) && /Pay with PayPal/.test(recharge) && !/CardFields\(/.test(recharge) && !/wallet-card-entry|cardNumber|expiryDate|securityCode/.test(recharge) && /nativeStoreBillingRequired/.test(recharge)],
  ['Recharge-specific regression check is part of the repository npm scripts', packageJson.scripts['check:recharge-experience'] === 'node scripts/check-recharge-experience.mjs'],
];

let failed = false;
for (const [label, passed] of checks) {
  if (passed) console.log('PASS ' + label);
  else {
    failed = true;
    console.error('FAIL ' + label);
  }
}
assert.equal(failed, false, 'One or more Tikora Recharge experience checks failed.');
console.log('Verified ' + checks.length + ' Tikora Recharge UI, routing, package-preservation and LIVE-continuity invariants.');
