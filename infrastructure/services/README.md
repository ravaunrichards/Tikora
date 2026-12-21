# Tikora — Three unified application services

This deployment bundle adds three separate Render services without adopting, replacing, or modifying the existing Tikora services.

## Services

| Render service | Runtime | Purpose |
|---|---|---|
| tikora-backend-v2 | Node web service | Existing Tikora API gateway runtime, configured to route to the existing identity, social, live, messaging, media, commerce, notifications, moderation, and admin services. |
| tikora-frontend-v2 | Static site | Builds the existing React/Vite application from the repository root and publishes `dist`. |
| tikora-fullstack-v2 | Node web service | Builds the same React/Vite application and serves it with a same-origin `/v1/*` reverse proxy to the backend. |

All three are configured for automatic deployment from this feature branch. The Blueprint uses the Free Render plan to avoid silently authorizing paid service costs; Free services may sleep or have resource limits.

## Manual values required at first Blueprint sync

Render deliberately does not expose existing secret values through its service inspection API. The Blueprint therefore marks secret/public-provider values as manual inputs rather than fabricating them.

### Backend service
- `TIKORA_SHARED_SERVICE_TOKEN`: must exactly match the existing shared `TIKORA_SERVICE_TOKEN` used by the nine existing domain services. Do not generate a different token for the gateway.
- `TIKORA_SHARED_SUPABASE_URL`: the same Supabase project URL used by Tikora.
- `TIKORA_SHARED_SUPABASE_CLIENT_KEY`: the Supabase publishable/anon client key for that project.

### Frontend service
- `VITE_SUPABASE_URL`: same Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: publishable/anon key only; never a service-role key.
- `VITE_LIVEKIT_URL`: the browser-facing LiveKit WebSocket URL.

No service-role key, PayPal secret, LiveKit API secret, or other server-only credential is put into a browser build. Existing domain services retain their current provider secrets and are not changed by this bundle.

## Important integration note

The backend gateway forwards requests to the existing v2 domain services. The shared service token must match the existing domain services' configured `TIKORA_SERVICE_TOKEN`; otherwise gateway health may pass but routed requests will be rejected. The frontend and fullstack services use the same backend API contract. Fullstack proxies `/v1/*` server-side so browser API calls remain same-origin.

## Verification after first sync

1. Confirm all three Render services finish their first deploy.
2. Check `/health` and `/ready` on each service.
3. Check the backend `/v1/platform/status` endpoint; all nine existing domain services should report healthy.
4. Sign in through the frontend and fullstack URLs and verify an authenticated API request.
5. Check the Render deploy logs and browser console for build/runtime errors.

A successful build alone does not prove provider credentials, account permissions, Supabase policies, or every product workflow are operational.
