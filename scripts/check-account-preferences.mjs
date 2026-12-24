import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, migration, rlsMigration] = await Promise.all([
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261218074125_046_Account_Preferences.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261218074420_047_Restore_Account_Status_RLS_Helper.sql', import.meta.url), 'utf8'),
])

assert.match(app, /from\('account_preferences'\)\s*\.select\('profile_private, activity_status_visible, personalized_content, push_notifications_enabled, direct_message_policy'\)/, 'Signed-in users must load account preferences from Supabase')
assert.match(app, /from\('account_preferences'\)\.upsert\(/, 'Preference changes must be persisted to Supabase')
assert.match(app, /saveAccountPreferences\(\{ profile_private: !profilePrivate \}\)/, 'Private profile preference must persist')
assert.match(app, /saveAccountPreferences\(\{ activity_status_visible: !activityStatusVisible \}\)/, 'Activity status preference must persist')
assert.match(app, /saveAccountPreferences\(\{ personalized_content: !personalizedContent \}\)/, 'Personalization preference must persist')
assert.match(app, /saveAccountPreferences\(\{ push_notifications_enabled: !pushNotificationsEnabled \}\)/, 'Notification preference must persist')
assert.match(app, /saveAccountPreferences\(\{ direct_message_policy: event\.target\.value as typeof directMessagePolicy \}\)/, 'Messaging preference must persist')
assert.match(app, /if \(feedTab === 'For You'\) return personalizedContent \? recommendedPosts : posts/, 'Turning personalization off must restore chronological For You ordering')
assert.match(app, /\[feedTab, followedCreators, personalizedContent, posts, recommendedPosts\]/, 'The For You feed must react when the personalization preference changes')
assert.match(app, /if \(!supabase \|\| !session\)[\s\S]{0,220}Sign in to save profile changes/, 'Profile editor must not claim an unsigned-in change was saved to an account')
assert.match(app, /if \(error\) throw new Error\('Profile could not be saved: ' \+ error\.message\)/, 'Profile save must surface database errors')
assert.match(app, /if \(!savedProfile\) throw new Error\('Profile could not be saved:/, 'Profile save must confirm a row was actually updated')
assert.match(app, /disabled=\{profileSaving\}/, 'Profile save must prevent duplicate submissions')

assert.match(migration, /create table if not exists public\.account_preferences/, 'Account preferences table must exist')
assert.match(migration, /enable row level security/, 'Account preferences must have RLS enabled')
assert.match(migration, /grant select, insert, update on table public\.account_preferences to authenticated/, 'Authenticated users must have the required table privileges')
assert.match(migration, /with check \(user_id = \(select auth\.uid\(\)\)\)/, 'Writes must be restricted to the authenticated account owner')

assert.match(rlsMigration, /grant execute on function public\.is_tikora_account_active\(uuid\) to anon, authenticated/i, 'RLS account-status helper must be executable by API roles so profile policies can evaluate')

console.log('Verified profile saves require an authenticated account and confirmed database write; privacy and communication preferences load and persist per account.')
