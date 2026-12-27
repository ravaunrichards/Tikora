import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = [
  readFileSync(new URL('../supabase/migrations/070_Index_Admin_Foreign_Key_Columns.sql', import.meta.url), 'utf8'),
  readFileSync(new URL('../supabase/migrations/080_Index_Wallet_Sandbox_Transactions_User_ID.sql', import.meta.url), 'utf8'),
  readFileSync(new URL('../supabase/migrations/227_Tikora_Wallet_Cash_Exchange_Advisor_Hardening.sql', import.meta.url), 'utf8'),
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
  'idx_wallet_cash_exchange_admin_audit_actor_created',
  'idx_wallet_cash_exchange_settings_updated_by',
]
for (const name of expected) {
  assert.match(migration, new RegExp('create index if not exists ' + name + '\\b', 'i'), 'Missing foreign-key index: ' + name)
}
assert.doesNotMatch(migration, /drop index|drop table|truncate|delete from/i)
console.log('Verified all 15 foreign-key indexes are declared idempotently without destructive statements.')
