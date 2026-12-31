import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const migration = await readFile(new URL('../supabase/migrations/251_Harden_Anon_Security_Definer_Grants.sql', import.meta.url), 'utf8')
const manifest = JSON.parse(await readFile(new URL('../supabase/migration-manifest.json', import.meta.url), 'utf8'))

test('migration 251 removes anonymous access to trigger-only SECURITY DEFINER functions', () => {
  for (const signature of [
    'public.capture_tikora_live_concurrency_snapshot()',
    'public.end_tikora_live_broadcast_schedule()',
    'public.enforce_tikora_live_chat_controls()',
    'public.notify_tikora_live_schedule_started()',
    'public.is_tikora_profile_admin(uuid)',
  ]) {
    assert.match(migration, new RegExp('REVOKE EXECUTE ON FUNCTION ' + signature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' FROM PUBLIC, anon;', 'i'))
    assert.match(migration, new RegExp('GRANT EXECUTE ON FUNCTION ' + signature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' TO authenticated, service_role;', 'i'))
  }
  assert.doesNotMatch(migration, /REVOKE EXECUTE ON FUNCTION public\.can_view_tikora_live_room/)
})

test('public division rankings exclude private and inactive accounts before ranking', () => {
  assert.match(migration, /and public\.is_tikora_account_active\(m\.user_id\)/)
  assert.match(migration, /preferences\.profile_private/)
  assert.match(migration, /where m\.division = p_division/)
})

test('migration 251 is the next canonical manifest entry', () => {
  const entry = manifest.entries.find(item => item.sequence === 251)
  assert.equal(entry?.file, '251_Harden_Anon_Security_Definer_Grants.sql')
  assert.ok(entry.version > manifest.entries.find(item => item.sequence === 250).version)
})
