# Tikora unified backend V2

Ten Render backend web services share one versioned runtime: one API gateway and nine domain services. The React/Vite website remains a separate Render Static Site.

Request flow: browser -> API Gateway -> Identity / Social / Live / Messaging / Media / Commerce / Notifications / Moderation / Admin -> Supabase using the caller's JWT and RLS. Privileged provider operations continue through the existing Supabase Edge Functions.

The gateway exposes /v1/{service}/... and /v1/platform/status. It forwards the caller's bearer token, a request ID, and the server-only TIKORA_SERVICE_TOKEN. Domain services reject application requests without the trusted gateway token. The shared Supabase anon key is public; the service-role key, LiveKit secret and PayPal credentials must never be placed in this runtime or in frontend variables.

Implemented routes:
- GET /v1/platform/status on the gateway.
- GET /v1/identity/me: verifies the Supabase session and returns the caller's profile and own wallet summary.
- GET /v1/social/feed: reads public posts under the caller's RLS policy.
- GET /v1/notifications: reads the caller's notifications under RLS.
- GET /v1/commerce/coin-packages: reads active coin packages.
- POST /v1/commerce/checkout/orders: delegates to the paypal-create-order Edge Function.\n- POST /v1/commerce/checkout/capture: delegates to paypal-capture-order.\n- POST /v1/commerce/paypal/public-config: delegates to paypal-public-config.\n- POST /v1/commerce/paypal/sandbox-wallet: delegates to paypal-sandbox-wallet.
- POST /v1/live/token: delegates to the livekit-token Edge Function.

Messaging, media, moderation and admin roles are registered, discoverable and protected, but their product endpoints are not claimed as implemented until their schema, authorization rules and workflows are wired and tested.

Every backend service requires SERVICE_ROLE, SERVICE_NAME, TIKORA_SERVICE_TOKEN, SUPABASE_URL and SUPABASE_ANON_KEY. The gateway additionally requires IDENTITY_SERVICE_URL, SOCIAL_SERVICE_URL, LIVE_SERVICE_URL, MESSAGING_SERVICE_URL, MEDIA_SERVICE_URL, COMMERCE_SERVICE_URL, NOTIFICATIONS_SERVICE_URL, MODERATION_SERVICE_URL and ADMIN_SERVICE_URL.

Operational endpoints: /health, /ready, /v1/service-info, /v1/capabilities. Run npm test for the built-in test suite.
