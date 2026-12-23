import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, accountCenter, profileMigration, preferencesMigration] = await Promise.all([
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/AccountCenter.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261218074029_036_social_graph_and_profile_appearance.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/migrations/20261218074125_037_account_preferences.sql', import.meta.url), 'utf8'),
])

// Profile customisation is stored on the authenticated profile row, not only in local UI state.
assert.match(app, /display_name: profileDisplayName\.trim\(\)/, 'Profile editor must save the display name')
assert.match(app, /username: profileUsername\.trim\(\)/, 'Profile editor must save the username')
assert.match(app, /bio: profileBio\.trim\(\)/, 'Profile editor must save the biography')
assert.match(app, /profile_theme: profileTheme/, 'Profile editor must save the selected theme')
assert.match(app, /profile_wallpaper: profileWallpaper/, 'Profile editor must save the selected wallpaper')
assert.match(app, /\.update\(profileUpdate\)[\s\S]{0,180}\.eq\('id', session\.user\.id\)[\s\S]{0,120}\.select\('id'\)[\s\S]{0,100}\.maybeSingle\(\)/, 'Profile writes must be scoped to the authenticated profile and confirm persistence')
assert.match(app, /if \(!savedProfile\) throw new Error\('Profile could not be saved:/, 'Profile editor must not report success if no profile row was updated')
assert.match(app, /uploadTikoraDataUrl\(client, account\.user\.id, 'profiles'/, 'Profile photo and cover uploads must use the signed-in account storage path')
assert.match(profileMigration, /profiles_profile_theme_check[\s\S]*profile_theme in \('ocean', 'sunset', 'midnight', 'forest'\)/, 'Database must constrain supported profile themes')
assert.match(profileMigration, /profiles_profile_wallpaper_check[\s\S]*profile_wallpaper in \('aurora', 'coast', 'gradient', 'minimal'\)/, 'Database must constrain supported profile wallpapers')

 // Privacy and communication settings must load and save per authenticated account.
assert.match(app, /from\('account_preferences'\)[\s\S]{0,180}\.select\('profile_private, activity_status_visible, personalized_content, push_notifications_enabled, direct_message_policy'\)[\s\S]{0,180}\.eq\('user_id', userSession\.user\.id\)/, 'Preferences must load for the current authenticated account only')
assert.match(app, /from\('account_preferences'\)\.upsert\([\s\S]{0,180}user_id: session\.user\.id/, 'Preference writes must be scoped to the current authenticated account')
for (const field of ['profile_private', 'activity_status_visible', 'personalized_content', 'push_notifications_enabled', 'direct_message_policy']) {
  assert.ok(preferencesMigration.includes(field), 'Account preference schema must include ' + field)
}
assert.match(preferencesMigration, /enable row level security/i, 'Account preferences must enforce row-level security')
assert.match(preferencesMigration, /using \(user_id = \(select auth\.uid\(\)\)\)/, 'Users may read only their own account preferences')
assert.match(preferencesMigration, /with check \(user_id = \(select auth\.uid\(\)\)\)/, 'Users may write only their own account preferences')

// Saved account switching is an opt-in sign-in convenience, never a credential/session vault.
assert.match(accountCenter, /SAVED_ACCOUNT_HINTS_KEY = 'tikora\.savedAccountHints\.v1'/, 'Saved account hints must use a namespaced local key')
assert.match(accountCenter, /readSavedAccountHints\(\)[^{]*\{[\s\S]*?\.slice\(0, 5\)/, 'Saved account hints must be capped at five entries')
assert.match(accountCenter, /Remember this account on this device/, 'Saving an account hint must require an explicit user opt-in')
assert.match(accountCenter, /localStorage\.setItem\(SAVED_ACCOUNT_HINTS_KEY, JSON\.stringify\(next\)\)/, 'Only the selected sign-in hint list may be stored locally')
assert.match(accountCenter, /onSwitchAccount\(item\.email\)/, 'Selecting a saved hint must route through the account switch callback')
assert.match(accountCenter, /Passwords, access tokens and wallet data are never saved here/, 'The UI must disclose that credentials, tokens and wallet data are not stored')
assert.doesNotMatch(accountCenter, /localStorage\.setItem\([^\n]*(?:password|access_token|refresh_token)/i, 'Saved account hints must not persist passwords or auth tokens')

assert.match(app, /function switchAccount\(email\?: string\)/, 'Account switching must use the existing authentication flow')
assert.match(app, /setAuthEmail\(email \?\? ''\)/, 'Switching to a saved hint must prefill the email without restoring a session')
assert.match(app, /profileEmail=\{session\?\.user\.email \?\? ''\}/, 'Account security centre must receive the current account email')

console.log('Phase 10 profile, privacy, communication preference and saved-account switching regression checks passed.')
