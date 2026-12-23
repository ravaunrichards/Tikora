import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261223150000_phase12_admin_rbac_foundation.sql')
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
assert.doesNotMatch(migration, /grant (insert|update|delete|all) on table public\.tikora_admin_role_assignments to authenticated/i)
assert.doesNotMatch(migration, /insert into public\.tikora_admins/i)
assert.doesNotMatch(migration, /create or replace function public\.require_tikora_admin/i)
assert.match(legacy, /a\.role in \('admin','super_admin'\)/)
assert.match(design, /Keep the existing `tikora_admins` two-role contract intact/)
assert.match(adminUi, /rpc\('admin_get_access_context'\)/, 'Admin Centre must load the server-issued access context.')
assert.match(adminUi, /Department permission context/, 'Admin Centre must show department assignments as informational context.')
assert.match(adminUi, /every protected operation must still be authorised by its backend endpoint/, 'UI visibility must not be represented as an authorization boundary.')

console.log('Verified Phase 12 department RBAC schema, closed client table access, scoped/expiring/revocable grants, explicit-deny precedence, Super Admin compatibility and legacy RPC preservation.')
