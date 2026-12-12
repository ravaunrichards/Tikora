# TIKORA backend

TIKORA's privileged runtime is implemented as Supabase Edge Functions under `supabase/functions/`. Browser code must never receive the Supabase service-role key, LiveKit API secret, PayPal client secret, or Stripe secret.

## Current server functions

- `live-session-start`: validates the authenticated active account, creates a LiveKit room, and records a LIVE session.
- `livekit-token`: verifies the caller, account state, session visibility, membership role, follow relationship and reciprocal block restrictions before issuing a short-lived room token.
- `live-session-end`: host-only room shutdown and session finalization.

## Trust boundaries

- Authentication is verified with Supabase Auth.
- Privileged database reads/writes use a server-side service-role client.
- Client inputs are validated; participant roles are read from the database and are never accepted from the request body.
- LIVE access policy is shared from `security/live-safety/live-join-policy.ts`.
- LiveKit credentials exist only in Edge Function secrets.

## Deployment

See `backend/edge-functions/deploy.sh` and `supabase/functions/README.md`. Deploy only to a dedicated TIKORA Supabase project.
