# TIKORA Supabase Edge Functions

This folder contains deployable server-side functions for the dedicated TIKORA Supabase project.

## live-session-start and live-session-end

- `live-session-start` authenticates the caller, checks that the profile is active, creates a LiveKit room, and records a LIVE session in Supabase. If the database insert fails, it attempts to clean up the newly created room.
- `live-session-end` is host-only, closes the LiveKit room, marks the session ended, and marks active participant rows as left.

Both functions require the same LiveKit secrets listed below. The web LIVE panel calls these functions when a creator starts or ends a broadcast.

## livekit-token

Issues a short-lived LiveKit access token after validating the Supabase JWT, account status, LIVE session state, participant role, audience visibility, and reciprocal block restrictions.

Required Edge Function secrets:

- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the Edge Function environment. Never copy the service-role key into a browser or mobile app.

Deploy after applying all migrations to the dedicated TIKORA project:

```bash
supabase link --project-ref YOUR_TIKORA_PROJECT_REF
supabase secrets set LIVEKIT_URL=... LIVEKIT_API_KEY=... LIVEKIT_API_SECRET=...
supabase functions deploy livekit-token
```

Call the function with an authenticated Supabase access token and JSON body:

```json
{ "session_id": "00000000-0000-0000-0000-000000000000" }
```

The response includes a 15-minute LiveKit token, server URL, session ID, role, and publish permission. The caller must still connect to the LiveKit room using the returned credentials.

## Security notes

- The function validates the bearer token with Supabase Auth; JWT verification is enabled in `config.toml`.
- The service-role client is used only inside the function and is never returned.
- Suspended/banned accounts are denied.
- Viewers cannot publish; only host, co-host and multi-guest roles can publish.
- Follower-only sessions require an active follow relationship.
- Private and subscriber-only sessions are not issued viewer tokens by this initial implementation.
- Reciprocal blocks prevent a viewer/participant from joining the host's LIVE.
- Tokens are short-lived. The function does not create or end LIVE sessions, record streams, or implement client-side reconnect logic.
