# Tikora unified backend V2

Ten Render backend web services share one versioned runtime: one API gateway and nine domain services. The React/Vite website remains a separate Render Static Site.

Request flow: browser -> API Gateway -> Identity / Social / Live / Messaging / Media / Commerce / Notifications / Moderation / Admin -> Supabase using the caller's JWT and RLS. Privileged provider operations continue through the existing Supabase Edge Functions.

The gateway exposes /v1/{service}/... and /v1/platform/status. It forwards the caller's bearer token, a request ID, and the server-only TIKORA_SERVICE_TOKEN. Domain services reject application requests without the trusted gateway token. Each domain request also verifies the caller's Supabase session and checks the existing `is_tikora_account_active` RPC before reading or changing application data; an unavailable account-status check fails closed. The shared Supabase anon key is public; the service-role key, LiveKit secret and PayPal credentials must never be placed in this runtime or in frontend variables.

Implemented routes:
- GET /v1/platform/status on the gateway.
- GET /v1/identity/me: verifies the Supabase session and returns the caller's profile and own wallet summary.
- GET /v1/social/feed: reads public posts under the caller's RLS policy.
- GET /v1/notifications: reads the caller's notifications under RLS.
- GET /v1/commerce/coin-packages: reads active coin packages.
- POST /v1/commerce/checkout/orders: delegates to the paypal-create-order Edge Function.\n- POST /v1/commerce/checkout/capture: delegates to paypal-capture-order.\n- POST /v1/commerce/paypal/public-config: delegates to paypal-public-config.\n- POST /v1/commerce/paypal/sandbox-wallet: delegates to paypal-sandbox-wallet.
- POST /v1/live/token: delegates to the livekit-token Edge Function.

Implemented messaging routes:
- GET /v1/messaging/conversations: RLS-filtered recent inbox conversations and unread counts.
- GET /v1/messaging/conversations/{peerId}/messages: one-to-one message history.
- POST /v1/messaging/messages: send text or an existing storage media path; Supabase RLS enforces sender, recipient, block and account rules.
- PATCH /v1/messaging/messages/{messageId}/read: recipient-only read receipt.
- GET and PATCH /v1/messaging/inbox/preferences: restore and save mute, pin, bubble and alert preferences through the existing RLS-protected table and validated RPC.
- GET /v1/messaging/blocks; POST and DELETE /v1/messaging/blocks/{peerId}: existing block/unblock RPCs.

Implemented moderation routes:
- POST /v1/moderation/reports: submit a safety report through the existing rate-limited report RPC.
- GET /v1/moderation/reports: reporter's own report history under RLS.

Implemented Admin Centre routes:
- GET /v1/admin/dashboard, /reports, /accounts?search=..., and /audit-log.
- PATCH /v1/admin/reports/{reportId}: update report status.
- PATCH /v1/admin/accounts/{userId}/status: ban or restore account through the existing admin-only RPCs. Authorization is enforced by Supabase RPCs and audit logging remains in the database.

Media upload and delivery continue to use the existing Supabase Storage buckets and Storage RLS policies; this service does not proxy private media or introduce a second storage provider.

Every backend service requires SERVICE_ROLE, SERVICE_NAME, TIKORA_SERVICE_TOKEN, SUPABASE_URL and SUPABASE_ANON_KEY. The gateway additionally requires IDENTITY_SERVICE_URL, SOCIAL_SERVICE_URL, LIVE_SERVICE_URL, MESSAGING_SERVICE_URL, MEDIA_SERVICE_URL, COMMERCE_SERVICE_URL, NOTIFICATIONS_SERVICE_URL, MODERATION_SERVICE_URL and ADMIN_SERVICE_URL.

Operational endpoints: /health, /ready, /v1/service-info, /v1/capabilities. Run npm test for the built-in test suite.

## Client integration and rollout

The existing Inbox UI uses the V2 messaging routes for message sending, history, read receipts, conversation previews, inbox preferences, reporting and block/unblock only when both `VITE_TIKORA_API_URL` is configured and `VITE_TIKORA_API_ENABLED=true`. The existing Admin Centre uses V2 routes for its dashboard, account search/status, report queue and audit log under the same explicit opt-in. The feature flag defaults to false; without it, the current direct Supabase client/RPC paths remain in place even if a gateway URL is already configured. This prevents an accidental production cutover.

The API endpoints use the existing Supabase tables and RPC authorization. Do not enable the V2 URL for production users until the preview has passed authenticated browser-to-gateway tests and the provider/production capacity gates described above.
