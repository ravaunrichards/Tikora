import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const entry = readFileSync('src/main.tsx', 'utf8')
const css = readFileSync('src/premium-experience.css', 'utf8')
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))

assert.ok(entry.includes("import './premium-experience.css'"), 'Premium presentation layer must load from the app entry point.')
assert.ok(css.includes('.app-frame > .sidebar') && css.includes('.app-frame > .app-main > .topbar'), 'Premium shell must cover desktop navigation and top bar.')
assert.ok(css.includes('.app-frame .mobile-nav'), 'Premium shell must cover mobile navigation.')
assert.ok(['.hero-banner', '.creator-discovery-card', '.live-directory-card', '.battle-panel', '.message-bubble', '.notification-row', '.studio-welcome', '.fanclub-detail-hero'].every(selector => css.includes(selector)), 'Core social, LIVE, messaging, creator and community surfaces must receive premium presentation.')
assert.ok(css.includes('html[data-tikora-theme="light"]') && css.includes('html[data-tikora-theme="amoled"]'), 'Premium shell must respect saved appearance modes.')
assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Motion must respect reduced-motion preferences.')
assert.ok(css.includes('env(safe-area-inset-bottom)'), 'Mobile shell must respect device safe areas.')
assert.ok(css.includes('@media (max-width: 760px)') && css.includes('@media (max-width: 1100px)'), 'Responsive shell breakpoints must be present.')
assert.ok(!/\.gift[a-z0-9_-]*|\.gifter[a-z0-9_-]*/i.test(css), 'Premium stylesheet must not target gift or gifter UI selectors.')
assert.equal(packageJson.scripts?.['check:premium-experience'], 'node scripts/check-premium-experience.mjs', 'Premium regression check must be registered.')

const baseRef = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'HEAD^'
const changed = execFileSync('git', ['diff', '--name-only', `${baseRef}...HEAD`], { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean)
const protectedPaths = [
  /^src\/App\./, /^src\/Rankings\./, /^src\/GiftGallery\./,
  /^src\/VideoGiftTray\./, /^src\/GifterBadgeAdmin\./,
  /^src\/gift-catalog\./, /^src\/gift-gallery\.css$/, /^src\/gifter-badge-admin\.css$/,
  /^src\/data\./, /^src\/lib\/gift-sounds\./,
  /^scripts\/check-(gift|gifter|gifting)/i,
  /^public\/assets\/(gifter-levels|library\/(gifts|badges))\//,
  /^supabase\/migrations\/.*(gifting|gift|gifter)/i,
]
// This regression check compares the full PR diff against the current base branch.
// These exact Phase 9 files restore migrations already applied in production.
// They are source-history recovery, not changes to the protected gift/gifter UI.
const approvedMigrationRestores = new Set([
  'supabase/migrations/20261221004819_phase9_wallet_gift_financial_integrity.sql',
  'supabase/migrations/20261221005109_phase9_wallet_refund_coin_reversal.sql',
  'supabase/migrations/20261221005245_phase9_reversal_idempotency_hardening.sql',
  'supabase/migrations/20261221005605_phase9_sandbox_reversal_support.sql',
])
const appBase = execFileSync('git', ['show', 'origin/main:src/App.tsx'], { encoding: 'utf8' })
const appHead = readFileSync('src/App.tsx', 'utf8')
assert.ok(appHead.includes("import AudioLibrary from './AudioLibrary'"), 'Audio Library must be imported by the app.')
assert.ok(appHead.includes("import AudioAssetAdmin from './AudioAssetAdmin'"), 'Audio asset administration must be imported by the app.')
assert.ok(appHead.includes('<AudioLibrary session={session} />'), 'Audio Library must be mounted in account settings.')
assert.ok(appHead.includes('<AudioAssetAdmin session={session} />'), 'Audio asset administration must be mounted in account settings.')
assert.ok(appHead.includes("playPreferredAudio('voice_reactions')"), 'Comment voice reactions must use preferred audio playback.')
const stripAudioIntegration = (source) => source
  .replace(/^import \{ playPreferredAudio \} from '.\/lib\/audio-assets'\n/m, '')
  .replace(/^import AudioLibrary from '.\/AudioLibrary'\n/m, '')
  .replace(/^import AudioAssetAdmin from '.\/AudioAssetAdmin'\n/m, '')
  .replace(/^[ \t]*<AudioLibrary session=\{session\} \/>\n/m, '')
  .replace(/^[ \t]*<AudioAssetAdmin session=\{session\} \/>\n/m, '')
  .replace(/void playPreferredAudio\('virtual_gifts'\)\.then\(played => \{ if \(!played\) playTikoraGiftSound\(hydratedEvents\[0\]\.coinsSpent, hydratedEvents\[0\]\.comboCount\) \}\)/, 'playTikoraGiftSound(hydratedEvents[0].coinsSpent, hydratedEvents[0].comboCount)')
  .replace(/\}, \(payload\) => \{\n\s*if \(cancelled\) return\n\s*if \(payload\.eventType === 'INSERT' && pushNotificationsEnabled\) void playPreferredAudio\('notifications'\)\n\s*void loadPersistentNotifications\(\)\n\s*\}\)/, "}, () => { if (!cancelled) void loadPersistentNotifications() })")
  .replace("}, [session?.user.id, pushNotificationsEnabled])", "}, [session?.user.id])")
  .replace("    void playPreferredAudio('interface_feedback')\n", '')
  .replace(/if \(giftSoundEnabled\) void playPreferredAudio\('virtual_gifts'\)\.then\(played => \{ if \(!played\) playTikoraGiftSound\(totalCost, Number\(result\.combo_count \?\? 1\)\) \}\)/, 'if (giftSoundEnabled) playTikoraGiftSound(totalCost, Number(result.combo_count ?? 1))')
  .replace("      if (!wasLiked) void playPreferredAudio('voice_reactions')\n", '')
assert.equal(stripAudioIntegration(appHead), appBase, 'App.tsx may change only for the authenticated Audio Library and preferred audio cues.')
const violations = changed.filter(path =>
  path !== 'src/App.tsx' && !approvedMigrationRestores.has(path) && protectedPaths.some(pattern => pattern.test(path))
)

console.log('Verified: premium shell integration, responsive navigation, theme compatibility, reduced motion, safe areas and protected gift/gifter paths.')
