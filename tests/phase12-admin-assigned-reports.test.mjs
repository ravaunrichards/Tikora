import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync(new URL('../supabase/migrations/20261223180000_phase12_admin_assigned_reports.sql', import.meta.url), 'utf8')
const legacy = readFileSync(new URL('../supabase/migrations/20261218071451_tikora_admin_centre.sql', import.meta.url), 'utf8')

assert.match(migration, /create or replace function public\.admin_list_assigned_reports\(\)/)
assert.match(migration, /security definer[\s\S]*set search_path = ''[\s\S]*set row_security = off/)
assert.match(migration, /auth\.uid\(\) is not null/)
assert.match(migration, /public\.tikora_admin_has_permission\([\s\S]*'reports\.case\.read'[\s\S]*'resource'[\s\S]*r\.id/)
assert.match(migration, /limit 200/)
assert.match(migration, /revoke all on function public\.admin_list_assigned_reports\(\) from public, anon/)
assert.match(migration, /grant execute on function public\.admin_list_assigned_reports\(\) to authenticated/)
assert.doesNotMatch(migration, /insert into|update public\.|delete from/i, 'The assigned report endpoint must remain read-only.')
assert.match(legacy, /create or replace function public\.admin_list_reports\(\)[\s\S]*perform public\.require_tikora_admin\(\)/, 'Legacy report access must remain unchanged for legacy administrators.')

console.log('Verified department report reads are authenticated, read-only, exact-resource scoped, bounded, and separate from legacy administrator access.')
