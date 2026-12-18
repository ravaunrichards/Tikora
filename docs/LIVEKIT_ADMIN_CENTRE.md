# Tikora LiveKit Control Centre

The LiveKit Control Centre is available to Tikora Super Admins in Admin Centre. It calls the authenticated `livekit-admin-control` Supabase Edge Function; LiveKit API credentials never enter the browser bundle.

## Supported controls

- Connection health and active room inventory.
- Inspect room participants and their published tracks.
- Remove a participant from a room.
- Mute a participant's published track.
- End a room (disconnects all participants).
- List Egress jobs and stop an active Egress job.
- List Ingress endpoints and delete an ingress endpoint.
- Record every successful mutation in `tikora_admin_audit_log`.

## Required server secrets

Configure in Supabase Dashboard → Project Settings → Edge Functions → Secrets:

- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

These are the same server-side credentials used by Tikora's existing LIVE token, participant and recording functions. Do not add them to `VITE_*` variables, browser storage or source control. The function verifies the Supabase user session and requires `tikora_admins.role = 'super_admin'` before it creates a LiveKit API client.

## Platform boundary

LiveKit is Tikora's real-time media infrastructure. It does not manage Tikora sign-in providers, Supabase Auth users, SMTP/email templates, Postgres, or Supabase Storage buckets. Those controls remain in the separate Supabase Control Centre.

The standard LiveKit server API does not expose LiveKit Cloud project settings, API-key lifecycle, webhooks, project members, agent deployment or session observability. Those are available through the separate LiveKit Cloud API, which uses a user-authenticated session token and a LiveKit Cloud project ID, not the server API key/secret. Session tokens expire periodically (about 30 days) and require renewal. Organization billing and plan changes remain owner-level Cloud dashboard actions. This PR does not pretend those Cloud API controls are active without that separate authorization.

## Deployment and activation

The frontend and Edge Function can be deployed from the Tikora repository. Existing production secrets must be present for the controls to connect. If they are absent, the panel reports the provider as unconfigured and does not fabricate room or participant data. Run `npm run check:livekit-admin-centre`, Deno checks, typecheck and production build before merging/deploying.
