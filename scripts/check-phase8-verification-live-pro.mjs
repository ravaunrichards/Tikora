import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/177_Verification_Live_Pro_Memberships.sql')
const centre = read('src/VerificationMembershipCenter.tsx')
const app = read('src/App.tsx')
const admin = read('src/AdminCentre.tsx')
const types = read('src/types/database.types.ts')
const evidenceReview = read('supabase/functions/phase8-evidence-review/index.ts')
const liveRecording = read('supabase/functions/livekit-recording/index.ts')
const databaseTests = read('supabase/tests/phase8_verification_live_pro.test.sql')

for (const category of ['identity','creator','celebrity','business','brand','organisation']) assert.match(migration,new RegExp("'"+category+"'"))
for (const rpc of [
  'submit_account_verification_application','submit_live_pro_application',
  'submit_account_verification_appeal','submit_live_pro_appeal',
  'admin_review_account_verification','admin_review_live_pro_application',
  'admin_review_account_verification_appeal','admin_review_live_pro_appeal',
  'admin_revoke_account_verification','admin_grant_live_pro_membership',
  'admin_set_live_pro_membership_status','get_my_live_pro_entitlements','get_my_phase8_status'
]) assert.match(migration,new RegExp('function public\\.'+rpc+'\\('))
assert.match(migration,/perform public\.require_tikora_admin\(\)/)
assert.match(migration,/foreach t in array array\[[\s\S]*?'account_verification_applications'[\s\S]*?'live_pro_memberships'[\s\S]*?\] loop/, 'Sensitive verification and membership tables must be included in the protected-table loop')
assert.match(migration,/execute format\('alter table public\.%I enable row level security',t\)/, 'Every protected workflow table must have RLS enabled')
assert.match(migration,/execute format\('revoke all on public\.%I from anon, authenticated',t\)/, 'Direct client privileges must be revoked from every protected workflow table')
assert.match(migration,/account_verification_badges/)
assert.match(migration,/live_pro_tiers/)
assert.match(migration,/tikora-verification-evidence/)
assert.match(migration,/verification evidence owner upload/)
assert.match(migration,/values\s*\(\s*'tikora-verification-evidence'\s*,\s*'tikora-verification-evidence'\s*,\s*false\s*,\s*10485760/, 'Evidence storage must remain private with a 10 MiB upload limit')
assert.match(centre,/p_evidence_object_paths:evidencePaths/)
assert.match(centre,/storage\.from\('tikora-verification-evidence'\)\.upload/)
assert.match(centre,/ACCOUNT VERIFICATION CENTRE/)
assert.match(centre,/PROFESSIONAL BROADCASTER MEMBERSHIP/)
assert.match(centre,/submit_account_verification_application/)
assert.match(centre,/submit_live_pro_application/)
assert.match(centre,/admin_review_account_verification/)
assert.match(centre,/admin_review_live_pro_application/)
assert.match(app,/VerificationMembershipCenter/)
assert.doesNotMatch(admin,/Phase8VerificationAdmin/, 'The unfinished Phase 8 verification and LIVE PRO administration UI must remain absent from Admin Centre')
assert.match(app,/account_verification_badges/)
assert.match(app,/profile\.verificationCategories/)
assert.match(types,/account_verification_badges:/)
assert.match(evidenceReview,/is_tikora_profile_admin/)
assert.match(evidenceReview,/createSignedUrls\(paths as string\[\], 5 \* 60\)/)
assert.match(liveRecording,/production_tools === true/)
assert.match(liveRecording,/LIVE recording requires an active LIVE PRO membership/)
assert.match(databaseTests,/verification evidence bucket is private/)
assert.match(databaseTests,/authenticated users cannot directly read LIVE PRO membership records/)
console.log('Phase 8 separation, application RPCs, reviewer gates, RLS, membership entitlements, user centre and admin centre contracts are present.')
