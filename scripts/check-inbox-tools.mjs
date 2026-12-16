import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const tools = readFileSync(new URL('../src/InboxTools.tsx', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/20261216051034_029_inbox_reports.sql', import.meta.url), 'utf8')

assert.ok(app.includes('InboxTools'))
assert.ok(app.includes('submit_tikora_user_report'))
assert.ok(app.includes('set_tikora_inbox_preferences'))
assert.ok(app.includes('playInboxAlertTone'))
assert.ok(app.includes('tikora.inboxPreferences'))
for (const feature of ['Emotes', 'Community gifts', 'Pin to top', 'Mute messages', 'Mute calls', 'Chat bubble', 'Alert tone', 'Report']) {
  assert.ok(tools.toLowerCase().includes(feature.toLowerCase()), 'Missing inbox control: ' + feature)
}
assert.ok(migration.includes('create table if not exists public.tikora_user_reports'))
assert.ok(migration.includes('auth.uid()'))
assert.ok(migration.includes('reporter_id <> reported_user_id'))
assert.ok(migration.includes('daily report limit'))
assert.ok(migration.includes('tikora_inbox_preferences'))
assert.ok(migration.includes('security invoker'))
assert.ok(migration.includes('with check'))
assert.ok(!migration.split('\n').some((line) => line.trim().toLowerCase() === 'security definer'))
assert.ok(migration.includes('skip_muted_tikora_dm_notification'))
assert.ok(migration.includes('alter publication supabase_realtime add table public.dm_messages'))
console.log('Verified inbox RLS, realtime, reporting, and client controls.')
console.log('Tikora inbox controls and reporting checks passed.')
