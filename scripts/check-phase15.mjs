import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const registry=readFileSync('supabase/migrations/20261221020000_phase15_admin_department_rbac.sql','utf8')
const guards=readFileSync('supabase/migrations/20261221020200_phase15_strict_department_action_guards.sql','utf8')
const ui=readFileSync('src/AdminDepartmentAccess.tsx','utf8')
const centre=readFileSync('src/AdminCentre.tsx','utf8')

const departments=[
  'dashboard','users','creators_businesses','content_moderation','live_control','battles',
  'gifts_animation','financial','monetisation','verification','live_pro','social','gifters',
  'teams_rangers','rankings_recommendations','reports_appeals','security_fraud','notifications',
  'advertising_commerce','platform_configuration','infrastructure','audit_reporting'
]
for(const department of departments){
  assert.ok(registry.includes("'"+department+"'"),'missing department '+department)
  assert.ok(ui.includes("'"+department+"'"),'missing UI department '+department)
}
assert.match(registry,/alter table public\.tikora_admin_department_access enable row level security/i)
assert.match(registry,/revoke all on public\.tikora_admin_department_access from public, anon, authenticated/i)
assert.match(registry,/role = 'super_admin'[\s\S]*?Super Admin authorization required/i)
assert.match(registry,/admin_set_department_access[\s\S]*?insert into public\.tikora_admin_audit_log/i)
assert.match(registry,/department_access_revoked/i)
assert.match(registry,/check \(not can_manage or can_view\)/i)
assert.match(guards,/admin_check_department_access\('users','manage'\)/i)
assert.match(guards,/admin_check_department_access\('reports_appeals','manage'\)/i)
assert.match(guards,/User Management manage permission required/i)
assert.match(guards,/Reports & Appeals manage permission required/i)
assert.match(guards,/role = 'super_admin'[\s\S]*?return true/i)
assert.doesNotMatch(guards,/role in \('super_admin','admin'\)/i,'regular admin must not bypass department grants')
assert.match(guards,/account_banned/i)
assert.match(guards,/report_status_changed/i)
assert.match(ui,/admin_list_department_access/)
assert.match(ui,/admin_set_department_access/)
assert.match(ui,/window\.confirm/)
assert.match(centre,/AdminDepartmentAccess/)
assert.match(centre,/department-access/)
console.log('Phase 15 RBAC registry, Super Admin grant controls, audit events and strict moderation/report guards passed.')
