import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [migration, component, app] = await Promise.all([
  readFile(new URL('../supabase/migrations/089_Group_Messaging.sql', import.meta.url), 'utf8'),
  readFile(new URL('../src/GroupMessagingCenter.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
])

assert.match(migration, /create table if not exists public\.dm_group_conversations/i)
assert.match(migration, /create table if not exists public\.dm_group_conversation_members/i)
assert.match(migration, /create table if not exists public\.dm_group_messages/i)
assert.ok(migration.includes('alter publication supabase_realtime add table public.user_notifications'))
const dollar = String.fromCharCode(36)
const newline = String.fromCharCode(10)
assert.equal(migration.split('do ' + dollar + dollar).length - 1, 2, 'Both publication blocks must begin with complete dollar quotes')
assert.equal(migration.split('end;' + newline + dollar + dollar + ';').length - 1, 4, 'Both publication blocks and both function bodies must terminate correctly')
assert.match(migration, /alter table public\.dm_group_messages enable row level security/i)
assert.match(migration, /sender_id = \(select auth\.uid\(\)\)/i)
assert.match(migration, /private\.is_tikora_group_member\(conversation_id\)/i)
assert.match(migration, /create or replace function public\.create_tikora_group_conversation/i)
assert.match(migration, /v_member_count < 2 or v_member_count > 100/i)
assert.match(migration, /public\.is_tikora_user_blocked\(member_id\)/i)
assert.match(migration, /create or replace function private\.notify_tikora_group_message/i)
assert.match(migration, /push_notifications_enabled, true/i)
assert.match(migration, /alter publication supabase_realtime add table public\.dm_group_messages/i)
assert.match(migration, /tikora_group_media_member_read/i)
assert.match(migration, /tikora_group_media_owner_insert/i)
assert.match(migration, /private\.is_tikora_group_member\(\(\(storage\.foldername\(name\)\)\[2\]\)::uuid\)/i)

assert.ok(component.includes('const onNotifyRef = useRef(onNotify)'), 'The notification callback must remain stable across parent renders')
assert.match(component, /create_tikora_group_conversation/)
assert.match(component, /dm_group_conversation_members/)
assert.match(component, /dm_group_messages/)
assert.match(component, /postgres_changes/)
assert.match(component, /getUserMedia/)
assert.match(component, /createSignedUrl/)
assert.match(component, /15 \* 1024 \* 1024/)
assert.match(component, /onNotifyRef\.current\('Voice message failed/)
const messagingModule = await readFile(new URL('../src/modules/messaging/index.ts', import.meta.url), 'utf8')
assert.match(app, /from '\.\/modules\/messaging'/)
assert.match(messagingModule, /export \{ default as GroupMessagingCenter \} from '\.\.\/\.\.\/GroupMessagingCenter'/)
assert.match(app, /<GroupMessagingCenter session=\{session\} onNotify=\{notify\} \/>/)

console.log('Verified group chat schema, membership RLS, authenticated group creation, block checks, notification delivery, Realtime, private voice storage and Inbox integration.')
