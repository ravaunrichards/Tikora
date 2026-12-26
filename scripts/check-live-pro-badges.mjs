import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const admin = read('src/AdminCentre.tsx')
const app = read('src/App.tsx')
const profileCss = read('src/public-profile.css')
const badgeMigration = read('supabase/migrations/060_Admin_Manage_Live_Pro_Badges.sql')
const cleanupMigration = read('supabase/migrations/062_Retire_Legacy_Live_Pro_Badge_Storage.sql')
const grantsMigration = read('supabase/migrations/061_Secure_Live_Pro_Badge_Table_Grants.sql')
const types = read('src/types/database.types.ts')

// Live Pro remains a user-facing badge and secure backend capability, but its
// unfinished administration UI must not appear in the Admin Centre.
assert.doesNotMatch(admin, /LiveProBadgeAdmin|livepro.*Live Pro Badges|user_badges.*badge_id.*live_pro/)
assert.doesNotMatch(admin, /changeLivePro|admin_set_live_pro_badge/)
assert.match(app, /user_badges.*badge_id.*live_pro/)
assert.match(app, /livePro: Boolean\(liveProResult\.data\)/)
assert.match(app, /public-profile-live-pro/)
assert.match(profileCss, /public-profile-live-pro/)
assert.match(badgeMigration, /perform public\.require_tikora_admin\(\)/)
assert.match(badgeMigration, /live_pro_badge_granted/)
assert.match(badgeMigration, /live_pro_badge_removed/)
assert.match(badgeMigration, /revoke all on function public\.admin_set_live_pro_badge\(uuid, boolean, text\) from public, anon/)
assert.match(badgeMigration, /grant execute on function public\.admin_set_live_pro_badge\(uuid, boolean, text\) to authenticated/)
assert.match(cleanupMigration, /drop table if exists public\.live_pro_accounts/)
assert.match(cleanupMigration, /drop function if exists public\.admin_set_live_pro\(uuid, boolean\)/)
assert.match(grantsMigration, /revoke all on table public\.user_badges from public, anon, authenticated/)
assert.match(grantsMigration, /grant select on table public\.user_badges to anon, authenticated/)
assert.match(types, /admin_list_live_pro_accounts:/)
assert.match(types, /admin_set_live_pro_badge:/)
assert.doesNotMatch(types, /admin_set_live_pro:/)
assert.doesNotMatch(admin + app, /live_pro_accounts/)
console.log('Live Pro user-facing badge display, canonical storage, audit RPC authorization, and legacy cleanup remain valid; unfinished Admin Centre controls are absent.')
