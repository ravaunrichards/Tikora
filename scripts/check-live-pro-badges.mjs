import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (path) => readFileSync(new URL(path, new URL('../', import.meta.url)), 'utf8')
const admin = read('src/AdminCentre.tsx')
const adminCss = read('src/admin-centre.css')
const app = read('src/App.tsx')
const profileCss = read('src/public-profile.css')
const migration = read('supabase/migrations/20261219040000_live_pro_badge_admin_controls.sql')
const types = read('src/types/database.types.ts')

assert.match(admin, /admin_set_live_pro/)
assert.match(admin, /Grant badge/)
assert.match(admin, /Remove badge/)
assert.match(admin, /live_pro_accounts/)
assert.match(adminCss, /admin-live-pro-action/)
assert.match(app, /livePro: Boolean\(liveProResult\.data\)/)
assert.match(app, /public-profile-live-pro/)
assert.match(profileCss, /public-profile-live-pro/)
assert.match(migration, /perform public\.require_tikora_admin\(\)/)
assert.match(migration, /live_pro_badge_granted/)
assert.match(migration, /live_pro_badge_removed/)
assert.match(migration, /revoke all on function public\.admin_set_live_pro\(uuid, boolean\) from public, anon/)
assert.match(migration, /grant execute on function public\.admin_set_live_pro\(uuid, boolean\) to authenticated/)
assert.match(types, /admin_set_live_pro:/)
assert.match(types, /live_pro_accounts:/)
console.log('LIVE PRO badge admin controls, public badge display, and authorization checks are present.')
