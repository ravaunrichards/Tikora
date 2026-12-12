# TIKORA Provider Integrations

This package is a server-side integration foundation for TIKORA. It contains real SDK/API clients for Supabase, LiveKit, PayPal and Stripe, plus a readiness report for the other provider categories in the repository.

## Runtime and installation

- Node.js 22 or later
- Run `npm install` in this directory.
- Copy `.env.example` into a private local environment or deployment secret manager.
- Run `npm run typecheck`.

## Provider setup

### Supabase
Create a dedicated Supabase project for TIKORA. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and server-only `SUPABASE_SECRET_KEY`. The public client uses the publishable key; the admin client must remain on trusted servers. Enable RLS on every exposed table and write ownership-aware policies before exposing data.

### LiveKit

Webhook adapters must preserve the exact request bytes. The helper accepts a UTF-8 string or Node Buffer and passes the decoded raw body to the LiveKit SDK; do not parse and re-serialize the payload before signature verification.

Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`. Mint participant tokens only after the TIKORA backend has authenticated the user and authorized the requested room and publishing role. Never ship the API secret to clients.

### PayPal
Set sandbox credentials first, then configure a webhook in PayPal Developer and set `PAYPAL_WEBHOOK_ID`. Use unique request IDs for idempotent order creation/capture. Verify webhook signatures before processing events. Switch `PAYPAL_ENVIRONMENT` to `live` only after sandbox tests and merchant approval.

### Stripe
Optional alternative payment provider. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Webhook verification must receive the exact raw request body, not parsed/re-serialized JSON.

### Other providers
Google and Apple sign-in are configured through Supabase Auth provider settings; their OAuth credentials are not embedded in client code. Maps, email, SMS, push, object storage, AI and Render are represented in `providerReadiness()`; each needs a product-specific adapter and credentials before it can be marked operational.

## Security requirements

- Never commit real credentials, tokens, webhook secrets, private keys, or production URLs that reveal private infrastructure.
- Never send Supabase secret keys or LiveKit API secrets to browser/mobile clients.
- Validate the signed-in TIKORA identity and authorization before issuing LiveKit tokens or initiating payments.
- Validate PayPal and Stripe webhook signatures before changing order, wallet, or payout state.
- Make payment handlers idempotent and reconcile provider events against server-side order records.
- Do not treat provider readiness as proof that a live connection or webhook has been tested.

This package does not deploy services or modify any external provider account by itself. Actual activation requires TIKORA-specific provider accounts, credentials, webhook URLs, and environment configuration.
