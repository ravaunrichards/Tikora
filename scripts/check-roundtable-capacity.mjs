import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync(new URL('../supabase/migrations/20261219093848_071_071_correct_roundtable_one_guest_seat_capacity.sql', import.meta.url), 'utf8')
const expectedFunctions = [
  'enforce_tikora_multi_guest_seat_settings',
  'send_tikora_cohost_invitation',
  'set_tikora_multi_guest_layout',
  'set_tikora_multi_guest_layout_settings',
]
for (const name of expectedFunctions) {
  assert.match(migration, new RegExp('create or replace function public\\.' + name + '\\b', 'i'), 'Missing production function update: ' + name)
}
assert.equal((migration.match(/when 'Roundtable 1' then 9/g) ?? []).length, 5, 'All four capacity checks must use nine Roundtable 1 seats')
assert.doesNotMatch(migration, /when 'Roundtable 1' then 8/)
assert.match(migration, /v_pending_cohosts/)
assert.match(migration, /v_active_guests/)
assert.match(migration, /v_current_hosts/)
console.log('Verified Roundtable 1 capacity is nine in all four current Co-Host-aware Multi-Guest functions.')
