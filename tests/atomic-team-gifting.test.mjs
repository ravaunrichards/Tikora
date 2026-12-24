import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('team gifting is a server-side atomic transaction with strict recipient bounds', () => {
  const migration = read('supabase/migrations/20261223173500_175_atomic_team_gifting.sql')
  assert.match(migration, /create or replace function public\.send_team_gift\(/)
  assert.match(migration, /security definer[\s\S]*set search_path = ''[\s\S]*set row_security = 'off'/)
  assert.match(migration, /cardinality\(p_recipient_ids\) < 2 or cardinality\(p_recipient_ids\) > 10/)
  assert.match(migration, /p_quantity < 1 or p_quantity > 100/)
  assert.match(migration, /Each recipient can only appear once/)
  assert.match(migration, /Every recipient must be an active participant/)
})

test('team gifting validates each recipient and performs one aggregate wallet debit', () => {
  const migration = read('supabase/migrations/20261223173500_175_atomic_team_gifting.sql')
  assert.match(migration, /for v_recipient_id in[\s\S]*public\.is_tikora_account_active\(v_recipient_id\)/)
  assert.match(migration, /public\.is_tikora_user_blocked\(v_recipient_id\)/)
  assert.match(migration, /public\.tikora_gifting_preferences/)
  assert.match(migration, /v_total := v_cost::bigint \* p_quantity::bigint \* cardinality\(v_normalized_ids\)::bigint/)
  assert.match(migration, /update public\.wallets[\s\S]*coins = coins - v_total/)
  assert.equal((migration.match(/coins = coins - v_total/g) || []).length, 1)
  assert.match(migration, /insert into public\.wallet_transactions\([\s\S]*idempotency_key/)
})

test('team gifting serializes idempotency keys and returns the original result on retries', () => {
  const migration = read('supabase/migrations/20261223173500_175_atomic_team_gifting.sql')
  assert.match(migration, /create table if not exists public\.team_gift_requests/)
  assert.match(migration, /on conflict \(idempotency_key\) do nothing/)
  assert.match(migration, /for update;/)
  assert.match(migration, /This request key was already used for a different gift request/)
  assert.match(migration, /if v_request\.result is not null then\s+return v_request\.result;/)
  assert.match(migration, /set result = v_result/)
  assert.match(migration, /revoke all on function public\.send_team_gift/)
  assert.match(migration, /grant execute on function public\.send_team_gift\([\s\S]*to authenticated/)
})

test('generated Supabase types expose the atomic team gift RPC', () => {
  const types = read('src/types/database.types.ts')
  assert.match(types, /send_team_gift: \{[\s\S]*p_idempotency_key: string[\s\S]*p_recipient_ids: string\[\]/)
})
