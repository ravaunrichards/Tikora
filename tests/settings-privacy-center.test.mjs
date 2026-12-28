import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const component = readFileSync(new URL('../src/SettingsPrivacyCenter.tsx', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/230_Advanced_Settings_Privacy_Preferences.sql', import.meta.url), 'utf8')
const required = [
  'Manage posts', 'Content preferences', 'Notifications', 'Messages & calls', 'Bulletin board',
  'LIVE', 'Monetization', 'Time & wellbeing', 'Privacy & safety', 'Playback & display',
  'Filter keywords', 'Restricted Mode', 'Manage topics', 'Likes', 'Saves', 'Comments',
  'New followers', 'Reposts', 'Streaks', 'Who can voice call you', 'Who can video call you',
  'Direct message previews', 'New bulletins', 'Invitations', 'New members',
  'Creator ranking notifications', 'Promote order updates', 'Ads Manager',
  'Email notifications', 'SMS notifications', 'Clear cache', 'Clear downloads', 'Refresh your For You feed', 'Help Centre',
]
for (const label of required) {
  assert.ok(component.includes(label), 'Missing settings surface: ' + label)
}
assert.match(component, /advanced_settings/)
assert.match(component, /user_recommendation_preferences/)
assert.match(component, /interest_topics/)
assert.match(component, /role="switch"/)
assert.match(component, /tikora-offline-media/)
assert.match(migration, /add column if not exists advanced_settings jsonb/i)
assert.doesNotMatch(migration, /enable row level security/i)
assert.match(migration, /account_preferences_advanced_settings_object_check/)
console.log('TIKORA Settings & Privacy source contract passed.')
