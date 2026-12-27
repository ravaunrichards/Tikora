# PayPal LIVE and Sandbox environments

Tikora keeps LIVE as the default for every customer. The Sandbox option is visible only to authenticated Tikora administrators and is checked again by the Edge Functions; hiding the selector is not an authorization boundary.

## Supabase Edge Function secrets

Configure these secrets in the Supabase project before enabling Sandbox tests:

| Secret | Required value |
| --- | --- |
| `PAYPAL_LIVE_CLIENT_ID` | LIVE REST app client ID |
| `PAYPAL_LIVE_CLIENT_SECRET` | LIVE REST app secret |
| `PAYPAL_LIVE_WEBHOOK_ID` | Webhook ID created in the LIVE PayPal app |
| `PAYPAL_SANDBOX_CLIENT_ID` | Sandbox REST app client ID |
| `PAYPAL_SANDBOX_CLIENT_SECRET` | Sandbox REST app secret |
| `PAYPAL_SANDBOX_WEBHOOK_ID` | Webhook ID created in the Sandbox PayPal app |

Tikora pins API requests to the official PayPal host for the selected environment: `https://api-m.paypal.com` for LIVE and `https://api-m.sandbox.paypal.com` for Sandbox. API-base secrets are not required; any legacy `PAYPAL_*_API_BASE` values are ignored. The LIVE handler retains compatibility with the existing `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, and `PAYPAL_WEBHOOK_ID` secrets. Migrate those credentials to the `PAYPAL_LIVE_*` names when convenient. Sandbox never falls back to LIVE credentials.

Never put merchant secrets in frontend variables, source control, or client requests.

## Webhooks

Configure two separate PayPal webhook subscriptions:

- LIVE: `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/paypal-webhook`
- Sandbox: `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/paypal-webhook-sandbox`

Subscribe each to `PAYMENT.CAPTURE.COMPLETED`. Use the webhook ID for the matching environment in Supabase secrets. Each handler verifies signatures with only its own environment's credentials and refuses to credit an order from the other environment.

## Release and verification

1. Apply migration `20261219150100_045_paypal_dual_environment.sql` before deploying the updated functions.
2. Deploy `paypal-create-order`, `paypal-capture-order`, `paypal-public-config`, `paypal-webhook`, and `paypal-webhook-sandbox`.
3. Confirm LIVE still creates and captures against the production PayPal API.
4. Sign in as a Tikora admin and complete a Sandbox purchase with PayPal test buyer credentials.
5. Confirm Sandbox orders remain marked `sandbox`, LIVE orders remain `live`, and each webhook rejects cross-environment order references.
6. Confirm an ordinary account receives HTTP 403 when it requests Sandbox config or attempts to create a Sandbox order.

Sandbox coin credits are stored in a separate administrator test wallet and test ledger. They never change production wallet balances or production wallet transactions. A Sandbox transaction is not a LIVE payment and must never be presented as a real-money purchase.
