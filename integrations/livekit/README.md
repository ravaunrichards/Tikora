# LiveKit integration

The package exports the server-side LiveKit room and token helpers from `packages/provider-integrations`. Browser clients use `livekit-client` and request tokens from the authenticated `livekit-token` Supabase Edge Function.

Required secrets: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.

Never expose the API secret in web/mobile bundles. Room token permissions are derived from the server-verified LIVE role.
