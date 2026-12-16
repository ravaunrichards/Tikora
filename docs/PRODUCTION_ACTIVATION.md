# Tikora Production Activation Checklist

This document lists the external provider configuration still required before Tikora's LiveKit, story-cleanup and PayPal integrations can be considered production-ready. Do not put secret values in source control, the browser bundle, issue comments or ChatGPT messages.

## Verified current state

- Supabase project: `wqakxkumflxptmhwktoz`
- The production project already records all 35 timestamped migrations.
- The canonical application schema is `public`; all 63 public tables have RLS enabled.
- The private `tikora-media` bucket exists.
- Only `delete-tikora-account` is currently deployed.
- No sample accounts, posts, wallets, wallet transactions, gift events or stories were created during provisioning. The reference-backed gift catalogue is present as catalogue data, not as sent gifts or user balances.

## Supabase-managed Edge Function environment

Supabase supplies the project URL and platform keys to Edge Functions:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Do not copy the service-role key into frontend variables. It must remain server-side.

## LiveKit

Required Supabase Edge Function secrets:

- `LIVEKIT_URL` — the LiveKit server URL, typically a `wss://` endpoint.
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

Functions that require these values:

- `livekit-token`
- `manage-live-participant`

Without these secrets and deployment, authenticated LIVE token issuance, server-side participant moderation and real multi-host publishing are not production-active.

## Story cleanup

Required secret:

- `STORIES_CLEANUP_SECRET` — a strong, randomly generated server-only value used to authorize the cleanup endpoint.

Function:

- `cleanup-expired-stories`

The secret must also be used by the trusted scheduler that calls the function. Do not expose it to the browser.

## PayPal

Required Supabase Edge Function secrets:

- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_API_BASE` — exactly `https://api-m.paypal.com` for live or `https://api-m.sandbox.paypal.com` for sandbox.
- `PAYPAL_WEBHOOK_ID` — required for webhook signature verification.
- `TIKORA_APP_URL` — the real HTTPS production application origin used for checkout return and cancel URLs.

Functions:

- `paypal-create-order`
- `paypal-capture-order`
- `paypal-webhook`

Do not enable real-money top-ups until the merchant account, live-versus-sandbox environment, currency, price table, webhook registration, refund policy and user-facing payment terms have been verified. The repository must not simulate successful payments or credit coins without a verified PayPal capture.

## Deploy after secrets are configured

Install and authenticate the Supabase CLI with an authorized project access token, then deploy the missing functions individually:

```sh
supabase functions deploy livekit-token --project-ref wqakxkumflxptmhwktoz
supabase functions deploy manage-live-participant --project-ref wqakxkumflxptmhwktoz
supabase functions deploy cleanup-expired-stories --project-ref wqakxkumflxptmhwktoz
supabase functions deploy paypal-create-order --project-ref wqakxkumflxptmhwktoz
supabase functions deploy paypal-capture-order --project-ref wqakxkumflxptmhwktoz
supabase functions deploy paypal-webhook --project-ref wqakxkumflxptmhwktoz
```

After deployment, verify each function's status and logs, exercise authenticated LiveKit token issuance and participant removal, verify scheduled story cleanup with the shared secret, and complete a PayPal sandbox checkout plus signed webhook before enabling live payments.

## Production boundary

Until the relevant provider credentials and functions are in place:

- LiveKit-backed publishing and moderation are unavailable.
- Scheduled story cleanup is unavailable.
- PayPal top-ups remain disabled.
- No integration should display a successful result based only on local UI state.
