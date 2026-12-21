import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261221006000_phase10_creator_studio_monetisation.sql')
const studio = read('src/CreatorStudio.tsx')
const admin = read('src/CreatorMonetizationAdmin.tsx')
const app = read('src/App.tsx')
const adminCentre = read('src/AdminCentre.tsx')

const checks = [
  ['creator analytics use actual post, LIVE, gift and Fan Club tables', /post_view_events/.test(migration) && /post_likes/.test(migration) && /live_room_viewer_activity/.test(migration) && /creator_gift_earnings/.test(migration) && /fan_club_memberships/.test(migration)],
  ['creator analytics are authenticated and scoped to auth.uid()', /if v_user is null then raise exception 'Authentication required'/.test(migration) && /where author_id = v_user/.test(migration)],
  ['creator cash ledger is protected by RLS and client writes are revoked', /alter table public\.creator_cash_ledger enable row level security/.test(migration) && /revoke insert, update, delete on public\.creator_cash_ledger from anon, authenticated/.test(migration)],
  ['cash earnings can only be recorded by the trusted service role', /auth\.role\(\) <> 'service_role'/.test(migration) && /grant execute on function public\.record_tikora_creator_cash_earning[\s\S]*to service_role/.test(migration)],
  ['cash earning records have idempotency and provider transaction uniqueness', /idempotency_key text not null unique/.test(migration) && /unique\(provider, provider_transaction_id\)/.test(migration) && /Earning idempotency or provider transaction was reused for different financial data/.test(migration)],
  ['monetisation approval requires cleared compliance', /p_status='approved' and p_compliance_status<>'cleared'/.test(migration)],
  ['payout requests require approved creators and available verified cash', /Creator monetisation approval is required/.test(migration) && /Payout amount exceeds verified available cash earnings/.test(migration)],
  ['payout allocation prevents duplicate spending of the same earnings', /creator_payout_allocations/.test(migration) && /p\.status in \('requested','approved','processing','paid'\)/.test(migration)],
  ['payout cannot be marked paid without a provider payout reference', /A verified provider payout reference is required before marking a payout paid/.test(migration)],
  ['payout and monetisation admin actions are audited', /creator_payout_'\|\|p_status/.test(migration) && /creator_monetization_'\|\|p_status/.test(migration)],
  ['Creator Studio loads server-calculated metrics, payout history and cash ledger', /get_tikora_creator_studio_overview/.test(studio) && /creator_payout_requests/.test(studio) && /creator_cash_ledger/.test(studio)],
  ['gift coins are explicitly kept separate from withdrawable cash', /Gift coins are support activity, not cash earnings or withdrawable funds/.test(studio) && /Gross gift coins/.test(studio)],
  ['brand partnership deal tracker is owner-scoped and integrated in Creator Studio', /creator_brand_partnerships/.test(read('supabase/migrations/20261221006100_phase10_creator_brand_partnerships.sql')) && /Brand partnership tracker/.test(studio)],
  ['creator account standing is returned from the platform account-status check', /account_standing/.test(migration) && /account_standing/.test(studio)],
  ['demographics are not fabricated when the platform does not collect them', /not_collected/.test(migration) && /does not currently collect verified age or regional audience demographics/.test(migration)],
  ['Creator Studio is wired to the existing publishing and Fan Club routes', /onOpenPublishing=\{\(\) => setScreen\('studio'\)\}/.test(app) && /onOpenFanClub=\{\(\) => setScreen\('fan-club'\)\}/.test(app) && /CreatorStudio/.test(app)],
  ['Admin Centre exposes creator application and payout review controls', /CreatorMonetizationAdmin/.test(adminCentre) && /admin_review_tikora_creator_payout/.test(admin) && /admin_review_tikora_creator_monetization/.test(admin)],
]

let failures = 0
for (const [label, passed] of checks) {
  if (!passed) failures += 1
  process.stdout.write((passed ? 'PASS ' : 'FAIL ') + label + '\n')
}
assert.equal(failures, 0, failures + ' Creator Studio checks failed.')
