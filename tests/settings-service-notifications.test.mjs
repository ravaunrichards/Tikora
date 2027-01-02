import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync('supabase/migrations/257_Settings_Service_Notifications.sql', 'utf8')
const manifest = JSON.parse(readFileSync('supabase/migration-manifest.json', 'utf8'))

test('Family invitation creation and response notify the correct account', () => {
  assert.match(migration, /new\.invitee_user_id/)
  assert.match(migration, /new\.invited_by/)
  assert.match(migration, /family_invitation_response/)
  assert.match(migration, /after insert on public\.tikora_family_invitations/)
  assert.match(migration, /after update of status on public\.tikora_family_invitations/)
})

test('Legacy Contact nomination and consent responses notify the correct account', () => {
  assert.match(migration, /new\.legacy_contact_user_id/)
  assert.match(migration, /new\.user_id/)
  assert.match(migration, /legacy_contact_invitation/)
  assert.match(migration, /legacy_contact_response/)
  assert.match(migration, /after update of contact_consent_status on public\.account_legacy_contacts/)
})

test('Notification trigger functions are private, search-path hardened and not directly executable by users', () => {
  assert.equal((migration.match(/security definer/g) ?? []).length, 4)
  assert.equal((migration.match(/set search_path = ''/g) ?? []).length, 4)
  assert.equal((migration.match(/set row_security = off/g) ?? []).length, 4)
  assert.equal((migration.match(/revoke all on function private\./g) ?? []).length, 4)
})

test('Notification migration is registered with canonical provenance', () => {
  const entry = manifest.entries.find((item) => item.sequence === 257)
  assert.ok(entry)
  assert.equal(entry.file, '257_Settings_Service_Notifications.sql')
  assert.equal(entry.version, '20270101085419')
  assert.match(entry.gitBlobSha1, /^[a-f0-9]{40}$/)
})
