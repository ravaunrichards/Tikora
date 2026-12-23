import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261223150000_phase12_admin_rbac_foundation.sql')
const accountReadMigration = read('supabase/migrations/20261223160000_phase12_admin_account_profile_read.sql')
const assignmentWorkflow = read('supabase/migrations/20261223170000_phase12_admin_assignment_workflow.sql')
const assignmentWorkflow = read('supabase/migrations/20261223170000_phase12_admin_assignment_workflow.sql')
const legacy = read('supabase/migrations/20261218071451_tikora_admin_centre.sql')
const design = read('docs/PHASE_12B_RBAC_SECURITY_DESIGN.md')
const adminUi = read('src/AdminCentre.tsx')

assert.match(migration, /create table if not exists public\.tikora_admin_role_catalog/)
assert.match(migration, /create table if not exists public\.tikora_admin_permission_catalog/)
assert.match(migration, /create table if not exists public\.tikora_admin_role_permissions/)
assert.match(migration, /create table if not exists public\.tikora_admin_role_assignments/)
for (const table of ['tikora_admin_role_catalog', 'tikora_admin_permission_catalog', 'tikora_admin_role_permissions', 'tikora_admin_role_assignments']) {
  assert.match(migration, new RegExp('alter table public\\.' + table + ' enable row level security'))
  assert.match(migration, new RegExp('revoke all on table public\\.' + table + ' from public, anon, authenticated'))
}
assert.match(migration, /set search_path = ''/)
assert.match(migration, /set row_security = off/)
assert.match(migration, /public\.tikora_admins a[\s\S]*a\.role = 'super_admin'/)
assert.match(migration, /rp\.effect = 'deny'/)
assert.match(migration, /'permission_assignments', v_permissions/)
const accessContext = migration.slice(migration.indexOf('create or replace function public.admin_get_access_context()'))
assert.doesNotMatch(accessContext, /and rp\.effect = 'grant'/, 'The access context must include explicit deny assignments for accurate UI hints.')
assert.match(migration, /a\.expires_at is null or a\.expires_at > now\(\)/)
assert.match(migration, /a\.revoked_at is null/)
assert.match(migration, /a\.scope_type = 'global'[\s\S]*a\.scope_type = p_scope_type and a\.scope_id = p_scope_id/)
assert.match(migration, /grant execute on function public\.tikora_admin_has_permission\(text,text,uuid\) to authenticated/)
assert.match(migration, /grant execute on function public\.admin_get_access_context\(\) to authenticated/)
assert.match(accountReadMigration, /create or replace function public\.admin_list_account_profiles\(p_search text default null\)/)
assert.match(accountReadMigration, /public\.tikora_admin_has_permission\([\s\S]*'accounts\.profile\.read'[\s\S]*'resource'[\s\S]*u\.id[\s\S]*\)/, 'Account profile reads must be checked against the actual target user scope.')
assert.match(accountReadMigration, /limit 100/)
const accountReadColumns = accountReadMigration.slice(accountReadMigration.indexOf('returns table'), accountReadMigration.indexOf('language plpgsql'))
assert.doesNotMatch(accountReadColumns, /email|wallet|phone|private_message/i, 'The department account directory must not return email, wallet or unrelated private fields.')
assert.match(accountReadMigration, /revoke all on function public\.admin_list_account_profiles\(text\) from public, anon/)
assert.match(accountReadMigration, /grant execute on function public\.admin_list_account_profiles\(text\) to authenticated/)
assert.match(assignmentWorkflow, /create table if not exists public\\.tikora_admin_role_assignment_requests/)
assert.match(assignmentWorkflow, /revoke all on table public\\.tikora_admin_role_assignment_requests from public, anon, authenticated/)
assert.match(assignmentWorkflow, /requesting Super Admin cannot approve or reject their own request/)
assert.match(assignmentWorkflow, /p_expires_at <= now\\(\\) \\+ interval '1 hour'[\\s\\S]*p_expires_at > now\\(\\) \\+ interval '90 days'/)
assert.match(assignmentWorkflow, /p_scope_type is null or p_scope_type not in \\('global','resource'\\)/, 'Queue scopes must remain disabled until a trusted queue registry exists.')
assert.match(assignmentWorkflow, /p_scope_key = pc\\.scope_key/)
assert.match(assignmentWorkflow, /a\\.scope_key = pc\\.scope_key/, 'Resource assignments must match a permission-specific resource type.')
assert.match(assignmentWorkflow, /p_role_key not in \\('read_only_auditor','infrastructure_operator'\\)/, 'Global assignments must be restricted to approved low-risk templates.')
assert.match(assignmentWorkflow, /p_decision is null or p_decision not in \\('approve','reject'\\)/)
for (const action of ['requested','granted','rejected','expired','revoked']) {
  assert.match(assignmentWorkflow, new RegExp('admin_role_assignment_' + action))
}
assert.match(assignmentWorkflow, /from public\\.tikora_admin_role_assignment_requests q[\\s\\S]*for update/)
assert.match(assignmentWorkflow, /from public\\.tikora_admin_role_assignments a[\\s\\S]*for update/)
assert.match(assignmentWorkflow, /revoked_at = now\\(\\), revoked_by = v_actor, revocation_reason = v_reason/)
for (const signature of [
  'admin_list_role_assignment_requests(text)',
  'admin_list_role_assignments(uuid)',
  'admin_request_role_assignment(uuid,text,text,text,uuid,text,timestamptz)',
  'admin_review_role_assignment_request(uuid,text,text)',
  'admin_revoke_role_assignment(uuid,text)',
]) {
  assert.match(assignmentWorkflow, new RegExp('grant execute on function public\\.' + signature.replace(/[()]/g, '\\$&') + ' to authenticated'))
  assert.match(assignmentWorkflow, new RegExp('revoke all on function public\\.' + signature.replace(/[()]/g, '\\$&') + ' from public, anon'))
}
assert.match(assignmentWorkflow, /v_request\\.requested_by = v_actor/)
assert.match(assignmentWorkflow, /admin_role_assignment_granted[\\s\\S]*requested_by/)
assert.match(assignmentWorkflow, /A reason of 1 to 500 characters is required/)
assert.match(assignmentWorkflow, /A revocation reason of 1 to 500 characters is required/)
assert.match(assignmentWorkflow, /create table if not exists public\\.tikora_admin_role_assignment_requests/)
assert.match(assignmentWorkflow, /revoke all on table public\\.tikora_admin_role_assignment_requests from public, anon, authenticated/)
assert.match(assignmentWorkflow, /requesting Super Admin cannot approve or reject their own request/)
assert.match(assignmentWorkflow, /p_expires_at <= now\\(\\) \\+ interval '1 hour'[\\s\\S]*p_expires_at > now\\(\\) \\+ interval '90 days'/)
assert.match(assignmentWorkflow, /p_scope_type is null or p_scope_type not in \\('global','resource'\\)/, 'Queue scopes must remain disabled until a trusted queue registry exists.')
assert.match(assignmentWorkflow, /p_decision is null or p_decision not in \\('approve','reject'\\)/)
for (const action of ['requested','granted','rejected','expired','revoked']) {
  assert.match(assignmentWorkflow, new RegExp('admin_role_assignment_' + action))
}
assert.match(assignmentWorkflow, /from public\\.tikora_admin_role_assignment_requests q[\\s\\S]*for update/)
assert.match(assignmentWorkflow, /from public\\.tikora_admin_role_assignments a[\\s\\S]*for update/)
assert.match(assignmentWorkflow, /revoked_at = now\\(\\), revoked_by = v_actor, revocation_reason = v_reason/)
for (const signature of [
  'admin_list_role_assignment_requests(text)',
  'admin_list_role_assignments(uuid)',
  'admin_request_role_assignment(uuid,text,text,uuid,text,timestamptz)',
  'admin_review_role_assignment_request(uuid,text,text)',
  'admin_revoke_role_assignment(uuid,text)',
]) {
  assert.match(assignmentWorkflow, new RegExp('grant execute on function public\\.' + signature.replace(/[()]/g, '\\$&') + ' to authenticated'))
  assert.match(assignmentWorkflow, new RegExp('revoke all on function public\\.' + signature.replace(/[()]/g, '\\$&') + ' from public, anon'))
}
assert.match(assignmentWorkflow, /v_request\.requested_by = v_actor/)
assert.match(assignmentWorkflow, /admin_role_assignment_granted[\\s\\S]*requested_by/)
assert.match(assignmentWorkflow, /A reason of 1 to 500 characters is required/)
assert.match(assignmentWorkflow, /A revocation reason of 1 to 500 characters is required/)
assert.doesNotMatch(migration, /grant (insert|update|delete|all) on table public\.tikora_admin_role_assignments to authenticated/i)
assert.doesNotMatch(migration, /insert into public\.tikora_admins/i)
assert.doesNotMatch(migration, /create or replace function public\.require_tikora_admin/i)
assert.match(legacy, /a\.role in \('admin','super_admin'\)/)
assert.match(design, /Keep the existing `tikora_admins` two-role contract intact/)
assert.match(adminUi, /rpc\('admin_get_access_context'\)/, 'Admin Centre must load the server-issued access context.')
assert.match(adminUi, /Department permission context/, 'Admin Centre must show department assignments as informational context.')
assert.match(adminUi, /every protected operation must still be authorised by its backend endpoint/, 'UI visibility must not be represented as an authorization boundary.')

console.log('Verified Phase 12 department RBAC schema, closed client table access, scoped/expiring/revocable grants, explicit-deny precedence, Super Admin compatibility and legacy RPC preservation.')
