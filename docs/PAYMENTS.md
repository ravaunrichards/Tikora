# Secure wallet top-ups

Tikora's wallet top-up flow uses PayPal-hosted checkout. Tikora creates an order from an active server-configured package, redirects the signed-in user to PayPal, verifies the capture on the server, and credits coins through a single idempotent Postgres function.

## Card-data boundary

- Tikora does not render card-number, expiry-date or security-code inputs.
- Card entry and payment authorization happen on PayPal's hosted approval page, not in Tikora's React application. The Orders API is configured to request the billing/card landing page; PayPal can still vary the available funding option according to merchant and buyer eligibility.
- Tikora stores only the package/order snapshot, PayPal order/capture identifiers, status and wallet ledger reference. It does not store the card PAN, CVV or expiration date.
- Saved-card storage is not implemented. The disabled save-card line in the wallet is informational, not a vaulting promise.
- Whether PayPal offers a debit/credit card funding path depends on merchant-country, buyer-country and PayPal account eligibility. A Jamaican PayPal merchant can use standard Business Checkout; PayPal's country eligibility matrix does not list Jamaica for Expanded Checkout, and its saved-card/vault feature requires the expanded card-fields capability. Confirm the exact checkout options in the merchant account before activating live packages.

## Configure the merchant

1. Confirm the hosted Tikora project and repository have matching migration histories. Use `supabase migration list --remote` and `supabase db push --dry-run` only to inspect drift. Do not reset the hosted project or reapply migrations; the wallet schema and payment functions are already deployed.

2. Create the PayPal REST app for the environment you intend to activate. Configure the following as Supabase Edge Function secrets (never as `VITE_*` browser variables):

   ```bash
   supabase secrets set PAYPAL_SANDBOX_CLIENT_ID=<sandbox-client-id>
   supabase secrets set PAYPAL_SANDBOX_CLIENT_SECRET=<sandbox-client-secret>
   supabase secrets set PAYPAL_SANDBOX_WEBHOOK_ID=<sandbox-webhook-id>
   supabase secrets set PAYPAL_LIVE_CLIENT_ID=<live-client-id>
   supabase secrets set PAYPAL_LIVE_CLIENT_SECRET=<live-client-secret>
   supabase secrets set PAYPAL_LIVE_WEBHOOK_ID=<live-webhook-id>
   ```

   The public checkout return URL is already stored in Supabase Vault as `tikora_app_url` and currently points to the verified Render site `https://tikora-88n5.onrender.com`. The checkout function reads it through a service-role-only RPC; do not add a duplicate `TIKORA_APP_URL` Edge Function secret. Update the Vault secret if the production domain changes.

   Use the sandbox webhook endpoint `/functions/v1/paypal-webhook-sandbox` with `PAYPAL_SANDBOX_WEBHOOK_ID`; use the live endpoint `/functions/v1/paypal-webhook` with `PAYPAL_LIVE_WEBHOOK_ID`. Each environment has its own credentials and webhook ID. Tikora pins API traffic to PayPal's official Sandbox (`https://api-m.sandbox.paypal.com`) or Live (`https://api-m.paypal.com`) host based on the selected environment. `PAYPAL_*_API_BASE` values are no longer required or trusted. Legacy `PAYPAL_*` credential aliases are supported for existing live deployments only.

3. Deploy the functions:

   ```bash
   supabase functions deploy paypal-create-order
   supabase functions deploy paypal-capture-order
   supabase functions deploy paypal-webhook
   supabase functions deploy paypal-webhook-sandbox
   ```

4. In the PayPal developer dashboard, register a webhook pointing to:

   ```text
   https://<your-supabase-project-ref>.supabase.co/functions/v1/paypal-webhook
   ```

   Subscribe to `PAYMENT.CAPTURE.COMPLETED` and save the sandbox webhook ID as `PAYPAL_SANDBOX_WEBHOOK_ID` or the live webhook ID as `PAYPAL_LIVE_WEBHOOK_ID`, matching the endpoint. The handler verifies the original event body with PayPal before it processes any capture. The endpoint has JWT verification disabled only because PayPal calls it directly; it verifies every event using PayPal's signature-verification API before processing it.

5. Test the complete return, capture and webhook path with a sandbox buyer and merchant. Confirm the wallet increases once when both the browser capture and sandbox webhook arrive. Only then configure the live PayPal app.

## Separate hosted card checkout (WiPay)

The card option is a separate WiPay hosted checkout; it does not replace or route through PayPal wallet approval. The current WiPay Edge Functions accept `WIPAY_LIVE_ACCOUNT_NUMBER` (or the existing `WIPAY_MERCHANT_ID` alias) and `WIPAY_LIVE_API_KEY` (or `WIPAY_API_KEY`) as Supabase Edge Function secrets. WiPay Live remains blocked until those values are available to the Edge Functions, the provider is verified, and a successful test is recorded. Sandbox is restricted to Tikora administrators and uses the provider's sandbox endpoint. Keep the merchant disabled until verification passes; do not mark it verified manually.

## Configure coin packages

Migration 021 deliberately inserts **no** packages and sets `active = false` by default. The connected production database now has seven active USD packages and custom pricing enabled from 100 to 100,000 coins; these values are current database configuration, not migration defaults.

A trusted administrator must define the package policy and add rows to `public.wallet_topup_packages` using the Supabase Dashboard or another privileged server-side process. Set a positive `coins` quantity, a positive two-decimal `amount`, a three-letter ISO `currency_code`, an ordering value and `active = true` only after approval. The browser role has read access to active packages only and cannot insert or alter packages. Do not grant client-side write policies to this table.

The backend snapshots the selected package's coin quantity, amount and currency into the order. Client-submitted prices and coin quantities are ignored. The PayPal purchase-unit custom reference is matched to the internal order before crediting.

## Administrator-managed packages and custom quantities

The Admin Centre includes a Wallet & coins section. Authorized administrators can create, edit, activate and deactivate fixed packages. Package rows are inactive by default when created; the connected production database currently contains seven active USD packages. Only active rows appear to customers. Every package change is recorded in the existing Tikora administrator audit log.

Administrators can also configure custom coin pricing with a currency, a price-per-coin rate, and minimum/maximum quantities. Custom purchases are currently enabled in the connected production database with a USD rate and a configured range of 100–100,000 coins. Administrators must still confirm that the rate and terms remain approved before changing the policy. The customer submits only a coin quantity; the PayPal Edge Function reads the current settings and calculates the payable amount server-side. Client-supplied prices are never trusted. Custom order rows store the verified coin and fiat amount snapshot and do not require a fixed package ID.

The seven current packages and custom-coin setting are active in the connected database. Verify the sandbox and live PayPal credentials/webhooks separately before relying on either checkout environment; obtain approval before changing commercial pricing or activation.

## Recharge history

The wallet displays the ten most recent top-up orders for the signed-in account, newest first. The query is scoped to the authenticated user and is also constrained by the `wallet_topup_orders` row-level security policy. It shows the package coin quantity, fiat amount, creation time and order state (pending, completed, failed or cancelled); it never displays or stores card details.

## Order and credit protections

- Checkout requires an authenticated Supabase session.
- Each browser checkout request uses a UUID idempotency key; PayPal also receives a stable request ID.
- The capture function checks that the order belongs to the signed-in user and verifies the completed PayPal capture's amount, currency and order reference against the server-stored snapshot.
- The public webhook verifies PayPal's signature and accepts only completed captures whose provider order ID, internal custom reference, amount and currency match a Tikora order.
- Browser capture and webhook processing call the same database function. It locks the order, credits the wallet and inserts the `purchase` wallet transaction in one transaction. Repeated delivery with the same capture ID does not credit the wallet twice.
- Authenticated users can read their own orders but cannot insert orders, edit payment status, change package pricing or call the credit RPC.

## PayPal payouts (separate from checkout)

A separate `paypal-payout` Edge Function has been added for PayPal Payouts API submissions. It is not the checkout capture path and it does not convert Tikora virtual coins into cash.

- The route requires an authenticated user, a verified money-movement compliance profile, a provider capability marked verified and passed, provider credentials marked verified and passed, and a one-use owner-approved payout authorization bound to the recipient HMAC, exact amount and currency.
- The raw recipient email is sent to PayPal for the request but is not stored in Tikora. Tikora stores only a keyed HMAC-SHA-256 recipient reference, the provider payout batch ID and transfer lifecycle metadata. Set a unique 32+ character `TIKORA_PAYOUT_RECIPIENT_HASH_SECRET` in Supabase Edge Function secrets; do not reuse a PayPal credential.
- The route is blocked unless `PAYPAL_LIVE_PAYOUTS_ENABLED=true` (or the admin-only sandbox flag) is explicitly configured in Supabase Edge Function secrets. Both flags must remain false until PayPal enables Payouts on the merchant account and the separate capability verification and sandbox test are complete.
- Configure separate `PAYPAL_LIVE_PAYOUTS_WEBHOOK_ID` and `PAYPAL_SANDBOX_PAYOUTS_WEBHOOK_ID` secrets and register `/functions/v1/paypal-payout-webhook` with PayPal payout batch/item events. The webhook verifies signatures using the payout-specific webhook ID and reconciles transfer status.
- A payout uses the merchant's PayPal balance. The owner authorization is an approval control, not proof of available funds; the owner must verify the source of funds and payable obligation before authorizing it. The endpoint does not draw from a user's Tikora coin balance.
- PayPal account eligibility, country support, currency support, recipient validation, fees, holds and payout timing remain subject to PayPal's approval and response.

Deploy after migration review:
```bash
supabase functions deploy paypal-payout
supabase functions deploy paypal-payout-webhook
supabase functions deploy admin-authorize-payout
```

PayPal payout requests reserve the user's available cash in a separate payout-hold ledger account. A signed PayPal success event consumes the hold; a definitive failure releases it back to the user's available balance. The Admin Centre owner RPC `admin_portal_authorize_payout` creates a short-lived, one-use approval. The capability toggle RPC `admin_portal_set_provider_capability_enabled` refuses activation until both provider and capability evidence show verified credentials and a passed test.

## Not yet implemented

Tikora-to-Tikora cash P2P transfers and user cash balances are implemented in the guarded cash ledger, but remain disabled until the internal P2P capability is verified and activated and settled funding is available. Incoming bank/mobile-money adapters, creator revenue share, refunds/chargebacks automation, card vaulting and saved payment methods are not implemented by this change. Gross creator gift coins remain non-withdrawable. Do not treat coin wallet transfers as cash transfers.

## Current production activation status

The PayPal Edge Functions are deployed. The connected production database currently contains seven active USD packages, custom purchases enabled from 100 to 100,000 coins, and eight top-up order records. The protected provider-health endpoint was not invoked in this audit, so current PayPal OAuth and webhook registration status remain unverified. Verify the live merchant credentials, registered `PAYMENT.CAPTURE.COMPLETED` webhook and an authorized end-to-end checkout before treating payments as operational. Do not change package pricing or credit balances without approval and verified capture.

## Reference material

The two reference repositories are visual asset libraries. They do not provide executable payment code, pricing terms, merchant credentials or card-processing rules. Tikora remains the source of truth for the implementation.


## Cash-in, internal transfers and ledger

A separate PayPal cash-in flow has been added:
- `paypal-money-in-create` creates a PayPal CAPTURE order and returns the approval URL.
- `paypal-money-in-capture` captures the approved order and posts the confirmed capture to the cash ledger through a service-role-only database function.
- `paypal-money-in-webhook` verifies PayPal capture-completed events and reconciles the ledger if the customer does not return to the app.
- Cash-in is blocked until the PayPal `payin` capability and provider are independently verified and enabled. Separate `PAYPAL_LIVE_CASH_IN_ENABLED` / `PAYPAL_SANDBOX_CASH_IN_ENABLED` flags default to false.

An append-only, balanced debit/credit ledger and a TIKORA-internal transfer RPC are added. Member transfers require verified sender and recipient profiles, an activated internal P2P capability, and sufficient settled cash funds. The account balance is derived from ledger entries; no mutable cash balance is stored. Cash-in and P2P never credit or debit Tikora coins.

The Money & Transfers page is integrated into the TIKORA navigation. It shows the cash ledger balance, PayPal cash-in flow, internal transfer form and recent transfer history. The UI does not show a coin balance as cash.

Deploy after reviewing and applying migrations 212–218:
```bash
supabase functions deploy paypal-money-in-create
supabase functions deploy paypal-money-in-capture
supabase functions deploy paypal-money-in-webhook
supabase functions deploy paypal-payout
supabase functions deploy paypal-payout-webhook
supabase functions deploy admin-authorize-payout
```

## Still blocked by external prerequisites

- No bank-transfer or mobile-money adapter is included in this change. Each provider needs its own contract, credentials, webhooks, supported-country/currency validation, sandbox tests and reconciliation.
- The existing merchant directory is a directory, not a list of completed provider integrations. Only existing PayPal checkout and the new PayPal cash-in/payout code paths are present in this branch; all capability gates remain off until verified.
- TIKORA-internal P2P is disabled until an owner records a successful capability test with evidence and activates it. It cannot transfer funds until a provider cash-in or other authorized funding source has settled into the ledger.
- Before offering cash accounts, remittance or payouts in Jamaica or elsewhere, obtain jurisdiction-specific legal review and the appropriate Bank of Jamaica authorization or operate through an appropriately licensed financial partner.