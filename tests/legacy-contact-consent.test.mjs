import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync('supabase/migrations/256_Legacy_Contact_Consent.sql', 'utf8')
const account = readFileSync('src/AccountCenter.tsx', 'utf8')
const manifest = JSON.parse(readFileSync('supabase/migration-manifest.json', 'utf8'))

test('Legacy Contact nomination requires explicit acceptance by the nominated account', () => {
  assert.match(migration, /contact_consent_status/)
  assert.match(migration, /sync_tikora_legacy_contact_consent/)
  assert.match(migration, /contact_consent_status := 'pending'/)
  assert.match(migration, /old\.contact_consent_status in \('accepted', 'declined'\)/)
  assert.match(migration, /contact_consent_status := 'none'/)
  assert.match(migration, /account_legacy_contacts_contact_consent_update/)
  assert.match(migration, /grant update \(contact_consent_status, contact_accepted_at\)/)
  assert.match(account, /respondToNomination/)
  assert.match(account, /setContactUsername\(profile\?\.username/)
  assert.match(account, /Accept nomination/)
  assert.match(account, /Decline/)
})

test('Legacy Contact consent never grants account access or automatic ownership transfer', () => {
  assert.match(account, /Nomination and acceptance do not grant account access, transfer ownership/)
  assert.match(migration, /does not grant account access or authorize transfer/)
  assert.match(migration, /contact_accepted_at is not null/)
})

test('Legacy Contact migration is part of the canonical migration manifest', () => {
  const entry = manifest.entries.find((item) => item.sequence === 256)
  assert.ok(entry)
  assert.equal(entry.file, '256_Legacy_Contact_Consent.sql')
  assert.equal(entry.version, '20270101082500')
  assert.match(entry.gitBlobSha1, /^[a-f0-9]{40}$/)
})
