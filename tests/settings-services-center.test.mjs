import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const services = readFileSync('src/SettingsServicesCenter.tsx', 'utf8')
const migration = readFileSync('supabase/migrations/255_Settings_Cloud_Family_Device_Services.sql', 'utf8')
const manifest = JSON.parse(readFileSync('supabase/migration-manifest.json', 'utf8'))
const app = readFileSync('src/App.tsx', 'utf8')

test('TIKORA Cloud encrypts user files in-browser before upload and never stores the recovery passphrase', () => {
  assert.match(services, /AES-GCM/)
  assert.match(services, /PBKDF2/)
  assert.match(services, /iterations: 310000/)
  assert.match(services, /Encrypt & upload/)
  assert.match(services, /recovery passphrase is never sent to TIKORA/)
  assert.doesNotMatch(services, /from\('tikora_cloud_files'\)\.insert\([^)]*passphrase/)
})

test('Family groups use explicit invitations, consent and owner-controlled supervision preferences', () => {
  for (const name of ['tikora_family_groups', 'tikora_family_members', 'tikora_family_invitations']) assert.ok(migration.includes(name))
  assert.match(services, /Members must accept before joining/)
  assert.match(services, /respondInvitation/)
  assert.match(services, /Enable supervision/)
  assert.match(migration, /daily_screen_time_limit_minutes/)
  assert.match(migration, /archive_tikora_family_group_cleanup/)
  assert.match(migration, /status = 'revoked'/)
  assert.match(migration, /private\.is_tikora_family_owner/)
})

test('Device registry is user-owned, location is opt-in and only the current device can report a location', () => {
  assert.match(migration, /tikora_registered_devices/)
  assert.match(migration, /location_sharing_enabled/)
  assert.match(services, /device\.device_key_hash !== currentDeviceHash/)
  assert.match(services, /getCurrentPosition/)
  assert.match(services, /Stop location sharing/)
  assert.match(services, /does not remotely invalidate its OS or Supabase login session/)
})

test('Cloud objects and metadata are private and owner-scoped', () => {
  assert.match(migration, /values \('tikora-cloud', 'tikora-cloud', false/)
  assert.match(migration, /storage\.foldername\(name\).*auth\.uid\(\)/)
  assert.match(migration, /tikora_cloud_files_owner_all/)
  assert.match(migration, /tikora_family_groups_read_member/)
  assert.match(migration, /tikora_registered_devices_owner_all/)
})

test('Settings Services route is registered and sign-in gated', () => {
  assert.match(app, /'settings-services'/)
  assert.match(app, /SettingsServicesCenter session=\{session\}/)
  assert.match(app, /sessionRequiredScreens = new Set<Screen>\([^)]*'settings-services'/)
})

test('new Settings services migration is registered with canonical provenance', () => {
  const entry = manifest.entries.find((item) => item.sequence === 255)
  assert.ok(entry)
  assert.equal(entry.file, '255_Settings_Cloud_Family_Device_Services.sql')
  assert.equal(entry.version, '20270101081200')
  assert.match(entry.gitBlobSha1, /^[a-f0-9]{40}$/)
})
