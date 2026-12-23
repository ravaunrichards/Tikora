import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20261223170001_phase15_profile_rls_reliability.sql', import.meta.url), 'utf8')

test('profile SELECT RLS is split for anonymous and authenticated roles', () => {
  assert.match(migration, /drop policy if exists "profiles are visible to the community"/)
  assert.match(migration, /drop policy if exists "active accounts are visible in public profile reads"/)
  assert.match(migration, /to anon\s+using \(private\.is_tikora_account_active\(id\)\)/)
  assert.match(migration, /to authenticated[\s\S]*?not public\.is_tikora_user_blocked\(id\)/)
})

test('anonymous profile reads never query the private blocks table', () => {
  const anonPolicy = migration.split('create policy "anonymous visitors can read active profiles"')[1]?.split(';')[0] ?? ''
  assert.ok(anonPolicy.length > 0)
  assert.doesNotMatch(anonPolicy, /blocks/i)
  assert.match(migration, /public\.blocks/)
})

test('the migration preserves RLS and the existing least-privilege helper grants', () => {
  assert.match(migration, /profiles and blocks must both keep RLS enabled/)
  assert.match(migration, /anonymous users must not execute the block-status RPC/)
  assert.match(migration, /authenticated users must retain the block-status helper required by RLS/)
  assert.match(migration, /anonymous profile policy cannot evaluate the private account-status helper/)
})
