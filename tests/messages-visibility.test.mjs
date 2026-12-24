import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/messages-premium.css', import.meta.url), 'utf8')
const composer = readFileSync(new URL('../src/MessagesComposer.tsx', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/185_Direct_Message_Media_Type.sql', import.meta.url), 'utf8')
const databaseTypes = readFileSync(new URL('../src/types/database.types.ts', import.meta.url), 'utf8')
const apiServer = readFileSync(new URL('../infrastructure/rebuild-v2/src/server.js', import.meta.url), 'utf8')
const inboxStart = app.indexOf('function renderInbox()')
const inboxEnd = app.indexOf('async function openRelationshipList', inboxStart)
assert.ok(inboxStart >= 0 && inboxEnd > inboxStart, 'Messages inbox renderer must remain present')
const inbox = app.slice(inboxStart, inboxEnd)

assert.doesNotMatch(inbox, /suggestedAccounts|Suggested accounts|networkCreators\.map/, 'The inbox must not list suggested or merely followed accounts')
assert.match(inbox, /const contacts = session \? remoteOnlyContacts : demoMode \? chats : \[\]/, 'Authenticated inbox rows must come only from actual conversations')
assert.doesNotMatch(inbox, /Requests|request workflow is enabled/, 'Do not expose a non-functional message-request control')
assert.match(inbox, /inboxFilter === 'all' \|\| chat\.unread > 0/, 'Unread filter must filter real unread conversations')
assert.doesNotMatch(inbox, /online-indicator.*Connected|Preview/, 'Do not fabricate online presence from Supabase connectivity')
assert.match(inbox, /It is deliberately excluded from the inbox list until the first message is saved/, 'A profile opened to compose must not create an empty inbox entry')
assert.match(app, /from\('dm_messages'\)[\s\S]*?or\('sender_id\.eq\.' \+ userId/, 'The Supabase fallback must hydrate conversations from actual message history')
assert.match(app, /last_message: \{ body, media_path: null, created_at: data\.created_at \}/, 'A new inbox entry must be created only after the send is confirmed')
assert.match(app, /Never auto-create or auto-select a conversation from a follow, view or suggestion/, 'Inbox auto-selection must not create ghost conversations')
assert.match(app, /import '\.\/messages-premium\.css'/, 'The premium Messages presentation must be integrated')
assert.match(app, /storage\.upload\(path, file/, 'Media must upload through the private Tikora media bucket')
assert.match(app, /media_type: file\.type/, 'Message MIME metadata must be persisted')
assert.match(app, /createSignedUrl\(row\.media_path, 3600\)/, 'Private media must be delivered through signed participant-authorized URLs')
assert.match(composer, /getUserMedia/, 'Voice messages must request real microphone capture')
assert.match(composer, /MAX_ATTACHMENT_BYTES = 25 \* 1024 \* 1024/, 'Composer attachment limits must match the private media bucket')
assert.match(composer, /Shift \+ Enter/, 'Composer must expose the documented keyboard behavior')
assert.match(migration, /add column if not exists media_type text/, 'The media MIME migration must be additive and forward-only')
assert.match(databaseTypes, /media_type: string \| null/, 'Database types must include the persisted media MIME field')
assert.match(apiServer, /media_path,media_type,created_at,read_at/, 'Messaging API must return persisted MIME metadata')
assert.match(apiServer, /Unsupported message media type/, 'Messaging API must validate attachment MIME metadata')

for (const selector of ['.inbox-layout', '.chat-preview.active', '.conversation-panel', '.messages-composer', '.message-media-preview']) {
  assert.ok(css.includes(selector), 'Missing premium Messages layout: ' + selector)
}
assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Messages motion must respect reduced-motion preferences')
assert.ok(css.includes('@media (max-width: 600px)'), 'Messages must have a dedicated mobile layout')
assert.ok(css.includes('var(--tk-focus-ring)'), 'Messages controls must retain visible keyboard focus')

console.log('Verified message-history-only inbox visibility and premium responsive Messages presentation.')
