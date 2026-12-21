# Tikora LiveKit Test Console

A standalone static website for testing Tikora's LiveKit infrastructure without using the main Tikora frontend.

## What it tests

- Supabase sign-in and Edge Function access.
- Server-side LiveKit credential authentication through the existing `provider-diagnostics` function (super-admin account required).
- The existing production `livekit-token` function for a room the signed-in user is already authorized to publish to.
- Isolated LiveKit test rooms created through `livekit-test-session`.
- Browser camera, microphone, two-way media, multiple publishers/co-host style sessions, screen sharing, reconnects, and room cleanup.

Test rooms use a `tikora-test-` prefix, are not inserted into Tikora's public `live_rooms` table, and are configured to time out when empty. The test endpoint only issues credentials to authenticated Supabase users. The browser never receives `LIVEKIT_API_KEY` or `LIVEKIT_API_SECRET`.

## Static hosting

For Render Static Site:
- Repository: `https://github.com/ravaunrichards/Tikora`
- Branch: `feature/livekit-test-console`
- Root Directory: `livekit-test-console`
- Build Command: `echo "Static LiveKit test console - no build required"`
- Publish Directory: `.`

Serve over HTTPS. The page loads Supabase JS and LiveKit Client from esm.sh.

## First use

1. Open the deployed test console.
2. Enter the Tikora Supabase project URL and its public anon/publishable key.
3. Sign in using an existing Tikora account.
4. Run the service health check.
5. Create a test LIVE, then sign in from a second browser/device and join using the room code.
6. Enable camera and microphone on both devices to verify two-way media.
7. Test screen sharing where the browser/device supports it.
8. End the test room from the creator session.

## Required Supabase Edge Function Secrets

The existing Supabase project must already have valid:
- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

Keep their real values in Supabase Edge Function Secrets. Never place LiveKit API secrets in this static site, GitHub, or browser storage.

## Security notes

- Supabase URL and anon/publishable key are public client configuration, not service-role credentials.
- Do not add `SUPABASE_SERVICE_ROLE_KEY`, LiveKit API secret, or other server credentials to this website.
- Test-room tokens are short-lived and limited to a generated `tikora-test-` room.
- The isolated test endpoint checks the authenticated user's Supabase session and does not alter Tikora's production room records.
