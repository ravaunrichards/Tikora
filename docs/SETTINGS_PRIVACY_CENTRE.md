# TIKORA Settings & Privacy Centre

## Integration

The Settings & Privacy Centre is rendered inside the existing Settings & Privacy route in `src/App.tsx`. It uses the existing authenticated Supabase client and the existing `account_preferences` row for the current user.

Migration `230_Advanced_Settings_Privacy_Preferences.sql` adds `advanced_settings jsonb` to `public.account_preferences`. The table's existing owner-scoped row-level security policies remain responsible for access control. The new column is constrained to JSON objects and is not a place for credentials, secrets or tokens.

The generated database types include the new column. Migration 230 is registered in `supabase/migration-manifest.json` with its Git blob SHA-1 and the next sequential 14-digit Supabase version.

## Existing settings preserved

The pre-existing account preference columns remain unchanged: `profile_private`, `activity_status_visible`, `personalized_content`, `push_notifications_enabled` and `direct_message_policy`. The original account-switching, LIVE gifting, audio-library, screen-time, account-security and legacy-contact workflows remain on the Settings route.

## Advanced preference groups

The new component stores individual selections for post visibility and permissions, content recommendations, interaction notification categories, message previews, voice and video call preferences, bulletin notifications, LIVE and creator-ranking notifications, monetization updates, wellbeing reminders, discovery preferences, playback, appearance, accessibility and contact/location suggestions.

Keyword filters and muted-account names are stored in the owner-scoped advanced settings document. Followed topics are additionally loaded from and saved to the existing owner-scoped `user_recommendation_preferences.interest_topics` table. The component exposes a live For You feed refresh event that reuses the existing persistent feed loader. This persists the chosen topics in TIKORA's recommendation-preferences store; the current client feed loader was not rewritten to prove that every recommendation surface consumes those choices.

## Device storage

The storage summary uses the browser's Storage Manager estimate when available. Cache cleanup is intentionally limited to `tikora-cache-*` Cache Storage entries and `tikora.cache.*` localStorage keys. Offline-download cleanup targets only the IndexedDB database `tikora-offline-media`, which is the database used by the existing Offline Videos feature. Both destructive actions require explicit confirmation. The cache action does not delete saved offline videos, account rows, posts or media stored in Supabase.

## Integration boundaries

Saving a preference is not, by itself, proof that every related product surface enforces it. Existing server-enforced account preferences continue to use their original RPCs and RLS policies. The advanced JSON preferences are currently the persistence/UI layer for the new controls; feed filtering, broad account muting, post soft-deletion and recovery, bulletin-board product workflows, all notification transports, and independent voice/video call authorization still require integration with their corresponding feature services and server-side policies before those controls can be described as enforced.

The Family Pairing row is a preference for updates when that product capability is available; it does not create family links or guardian permissions. Email and SMS controls record delivery preferences but do not create a verified email/phone route or a sending provider. Background push scheduling still depends on device notification permission and a configured push provider.

## Verification

The Settings & Privacy source-contract test is `tests/settings-privacy-center.test.mjs` and runs under the repository's existing `npm test` script. The repository CI build, Android delivery workflow, Supabase migration checks and deployment checks are the authoritative integration gates.
