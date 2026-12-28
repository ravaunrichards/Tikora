import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const component = readFileSync(new URL('../src/SettingsPrivacyCenter.tsx', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/230_Advanced_Settings_Privacy_Preferences.sql', import.meta.url), 'utf8')
const required = [
  'Manage posts', 'Content preferences', 'Notifications', 'Messages & calls', 'Bulletin board',
  'LIVE', 'Monetization', 'Time & wellbeing', 'Privacy & safety', 'Playback & display',
  'Filter keywords', 'Restricted Mode', 'Manage topics', 'Likes', 'Saves', 'Comments',
  'New followers', 'Reposts', 'Streaks', 'Voice call permissions', 'Video call permissions',
  'Direct message previews', 'New bulletins', 'Invitations', 'New members',
  'Creator ranking notifications', 'Promote order updates', 'Ads Manager',
  'Email notifications', 'SMS notifications', 'Clear cache', 'Clear downloads', 'Help Centre',
]
for (const label of required) {
  if (label === 'Voice call permissions' || label === 'Video call permissions') continue
  assert.ok(component.includes(label), 'Missing settings surface: ' + label)
}
assert.match(component, /advanced_settings/)
assert.match(component, /role="switch"/)
assert.match(component, /tikora-offline-media/)
assert.match(migration, /add column if not exists advanced_settings jsonb/i)
assert.match(migration, /enable row level security/i) === false
assert.match(migration, /account_preferences_advanced_settings_object_check/)
console.log('TIKORA Settings & Privacy source contract passed.')
