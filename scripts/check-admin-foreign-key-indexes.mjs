import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = [
  readFileSync(new URL('../supabase/migrations/20261219093239_070_070_index_admin_foreign_key_columns.sql', import.meta.url), 'utf8'),
  readFileSync(new URL('../supabase/migrations/20261219230122_080_080_index_wallet_sandbox_transactions_user_id.sql', import.meta.url), 'utf8'),
].join('\n')
const expected = [
  'idx_company_departments_created_by',
  'idx_company_departments_parent_department_id',
  'idx_company_employee_assignments_assigned_by',
  'idx_company_employee_assignments_job_title_id',
  'idx_company_job_titles_created_by',
  'idx_company_job_titles_department_id',
  'idx_gifter_badge_admin_overrides_level',
  'idx_gifter_badge_admin_overrides_revoked_by',
  'idx_tikora_admin_audit_log_actor_user_id',
  'idx_tikora_admin_audit_log_target_user_id',
  'idx_tikora_admins_created_by',
  'idx_wallet_topup_settings_updated_by',
  'idx_wallet_sandbox_transactions_user_id',
]
for (const name of expected) {
  assert.match(migration, new RegExp('create index if not exists ' + name + '\\b', 'i'), 'Missing foreign-key index: ' + name)
}
assert.doesNotMatch(migration, /drop index|drop table|truncate|delete from/i)
console.log('Verified all 13 foreign-key indexes are declared idempotently without destructive statements.')
