import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const tools = readFileSync(new URL('../src/InboxTools.tsx', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/029_inbox_reports.sql', import.meta.url), 'utf8')

assert.match(app, /InboxTools/)
assert.match(app, /submit_tikora_user_report/)
assert.match(app, /set_tikora_inbox_preferences/)
assert.match(app, /playInboxAlertTone/)
assert.match(app, /tikora\\.inboxPreferences/)
for (const feature of ['Emotes', 'Community gifts', 'Pin to top', 'Mute messages', 'Mute calls', 'Chat bubble', 'Alert tone', 'Report']) {
  assert.ok(tools.toLowerCase().includes(feature.toLowerCase()), 'Missing inbox control: ' + feature)
}
assert.match(migration, /create table if not exists public\\.tikora_user_reports/)
assert.match(migration, /auth\\.uid\\(\\)/)
assert.match(migration, /reporter_id <> reported_user_id/)
assert.match(migration, /daily report limit/)
assert.match(migration, /tikora_inbox_preferences/)
assert.match(migration, /suppress_muted_tikora_dm_notification/)
assert.match(migration, /alter publication supabase_realtime add table public\\.dm_messages/)
console.log('Tikora inbox controls and reporting checks passed.')
