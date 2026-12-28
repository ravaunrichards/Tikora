# TIKORA Profile Views

## Scope
Profile Views records visits to registered public creator profile pages only. It does not consume or combine post, story, video, LIVE, follower, or general content-view metrics.

## User experience
- A dedicated Profile Views centre is embedded in Settings and Privacy.
- All views, recent visits, returning visitors, summary insights, and independent privacy settings are available from the centre.
- Opening another registered creator's profile records one event after the profile is loaded.
- The visitor feed subscribes to Supabase Realtime and refreshes when a new eligible visit arrives.
- The owner can disable recording, viewer-list attribution, notifications, repeat-visit display, visit timestamps, and stored history.
- Retention choices are 24 hours and 7 days for the free tier; 30 and 90 days require an active Premium entitlement.
- A visit is attributed only when both the visitor and profile owner permit viewer-list visibility. Blocking is checked server-side.
- Events are excluded from reads immediately after expiry and a daily pg_cron cleanup removes expired rows where pg_cron is installed.

## Database
Migration 238 creates:
- `profile_view_events`: one row per idempotent profile-view event, with expiry.
- `profile_view_settings`: owner-controlled preferences.
- `profile_view_notifications`: owner-scoped in-app view notification records.
- `profile_view_system_settings`: administrator-controlled global availability and retention limits.
- `profile_view_premium_access`: server-managed Premium entitlement bridge.

The client cannot read or write Premium entitlements or system configuration. The event table is protected by RLS; recording, listing, and administration are performed through narrowly scoped SECURITY DEFINER RPCs. The record RPC checks the authenticated viewer, target profile, platform switch, mutual visibility, and existing account-block policy.

## Administrator controls
Profile Views Management is exposed in both the standard Admin Centre and the owner Administrator portal. Administrators can enable/disable Profile Views and Premium Profile Views and set the global free/Premium retention ceilings. The panel exposes aggregate storage counts only, not private visitor identities.

## Premium integration boundary
The repository documents that paid recurring subscriptions are not yet activated. The migration therefore includes a service-role-only entitlement bridge (`profile_view_premium_access`) and fails closed for Premium retention and Premium Insights until a trusted subscription/billing service writes a valid entitlement. No client-side flag, local storage value, or administrator browser setting can grant a user Premium status. Connect the bridge to the approved subscription lifecycle before selling or advertising Premium Profile Views as active.

## Deployment and verification
- Add migration 238 to the normal TIKORA migration release after the existing migration-history reconciliation and disposable replay.
- Do not apply it directly to production or use `supabase db push` until the documented production migration-history discrepancy has been reconciled and the migration sequence replayed.
- Verify the daily cleanup job exists after applying the migration; the migration schedules it only when `cron.job` is available.
- Run `npm test`, `npm run typecheck`, and `npm run build`; then verify a two-account mutual-visibility test, blocked-account test, retention expiry test, RLS isolation test, Realtime update, and service-role entitlement grant/revoke against a disposable Supabase stack.
