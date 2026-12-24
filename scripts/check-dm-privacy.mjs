import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [privacyMigration, preferencesMigration, socialMigration] = await Promise.all([
  readFile(new URL('../supabase/migrations/20261220083507_085_enforce_dm_message_privacy.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261218074125_046_account_preferences.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261218074029_045_social_graph_and_profile_appearance.sql', import.meta.url), 'utf8'),
])

assert.match(preferencesMigration, /direct_message_policy text not null default 'Followers'/, 'Missing preferences must use the documented Followers default')
assert.match(preferencesMigration, /direct_message_policy in \('Everyone', 'Followers', 'No one'\)/, 'The supported recipient privacy values must remain constrained')

assert.match(privacyMigration, /create or replace function private\.can_send_tikora_direct_message\(\s*p_sender_id uuid,\s*p_recipient_id uuid\s*\)/i, 'The policy helper must live in the private schema')
assert.match(privacyMigration, /security definer[\s\S]*?set search_path = ''[\s\S]*?set row_security = off/i, 'The helper must use a fixed empty search path and intentionally bypass recipient preference RLS')
assert.match(privacyMigration, /p_sender_id = \(select auth\.uid\(\)\)/, 'The helper must reject caller-supplied sender identity')
assert.match(privacyMigration, /not public\.is_tikora_user_blocked\(p_recipient_id\)/, 'The helper must preserve block and inactive-account enforcement')
assert.match(privacyMigration, /when 'Everyone' then true/i, 'Everyone must permit a non-blocked sender')
assert.match(privacyMigration, /when 'Followers' then exists\s*\([\s\S]*?f\.follower_id = p_sender_id[\s\S]*?f\.followed_id = p_recipient_id/i, 'Followers must require the sender to follow the recipient')
assert.match(privacyMigration, /when 'No one' then false/i, 'No one must reject all inbound direct messages')
assert.match(privacyMigration, /coalesce\([\s\S]*?ap\.direct_message_policy[\s\S]*?'Followers'/i, 'Accounts without a preference row must default to Followers')
assert.match(privacyMigration, /revoke all on function private\.can_send_tikora_direct_message\(uuid, uuid\)\s+from public, anon, authenticated/i, 'The helper must not be executable by public roles by default')
assert.match(privacyMigration, /grant execute on function private\.can_send_tikora_direct_message\(uuid, uuid\)\s+to authenticated/i, 'Authenticated RLS evaluation must be able to call the private helper')
assert.match(privacyMigration, /create policy "users send direct messages as themselves"[\s\S]*?sender_id = \(select auth\.uid\(\)\)[\s\S]*?private\.can_send_tikora_direct_message\(sender_id, recipient_id\)/i, 'The dm_messages INSERT policy must enforce the helper')

assert.match(socialMigration, /create policy "users send direct messages as themselves"[\s\S]*?and not public\.is_tikora_user_blocked\(recipient_id\)/i, 'The new policy must replace the existing block-aware message policy')
console.log('Verified Tikora direct-message RLS enforces Everyone, Followers, No one, sender identity, block/account status and the Followers default.')
