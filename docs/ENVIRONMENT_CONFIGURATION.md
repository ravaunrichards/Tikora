# Tikora Environment Configuration Guide

This is the canonical index for locating Tikora environment configuration. Keep provider credentials in their provider secret stores; this guide records names, ownership, and destinations only. **Never put credential values in this file, source control, issue comments, or pull-request descriptions.**

## 1. Where configuration belongs

| Area | Configuration location | Purpose |
|---|---|---|
| Website | Render `tikora-main` service | Browser-safe `VITE_*` values and public app settings |
| LiveKit | Render `tikora-live-v2-qec5` service | LiveKit server credentials, recording/egress settings |
| Supabase | Supabase project secrets; Render services as required | Supabase project URL, public client key, server-only service role |
| PayPal | Render `tikora-commerce-v2-qec5` service | Sandbox and live client/webhook configuration |
| Internal services | Each corresponding Render backend service | Service identity, Supabase connection, internal service token |
| Deployment automation | GitHub Actions repository secrets (current workflow scope) | Render deployment API access and Supabase CLI access |

## 2. Render services

Use these names to locate each service in the Render Dashboard. Service IDs are included to disambiguate similarly named services.

| Logical area | Render service | Service ID | Type |
|---|---|---|---|
| SystemCare | `tikora-systemcare` | `srv-dclegl8m7kps73brjgd0` | Web service |
| MeetWave web | `meetwave-web` | `srv-dckneuafngtc73cmvvq0` | Static site |
| LiveKit test console | `tikora-livekit-test-console` | `srv-dckeem3ncjis73cpbag0` | Static site |
| Full-stack app | `tikora-fullstack-v2-tgs5` | `srv-dckcfgjl550s7395aot0` | Web service |
| Backend app | `tikora-backend-v2-tgs5` | `srv-dckcf13l550s73958iu0` | Web service |
| Frontend app | `tikora-frontend-v2-tgs5` | `srv-dckcf13l550s73958itg` | Static site |
| Main website | `tikora-main` | `srv-dcjnccks728c738vrki0` | Static site |
| Preview website | `tikora-web-v2-preview` | `srv-dcjmnngm7kps73aphtl0` | Static site |
| Moderation | `tikora-moderation-v2-qec5` | `srv-dcjmkvlbedkc7386jlb0` | Web service |
| Commerce | `tikora-commerce-v2-qec5` | `srv-dcjmkvlbedkc7386jl5g` | Web service |
| Media | `tikora-media-v2-qec5` | `srv-dcjmkvlbedkc7386jl8g` | Web service |
| API gateway | `tikora-api-gateway-v2-qec5` | `srv-dcjmkvlbedkc7386jl80` | Web service |
| Notifications | `tikora-notifications-v2-qec5` | `srv-dcjmkvlbedkc7386jl70` | Web service |
| Messaging | `tikora-messaging-v2-qec5` | `srv-dcjmkvlbedkc7386jl7g` | Web service |
| Identity | `tikora-identity-v2-qec5` | `srv-dcjmkvlbedkc7386jl60` | Web service |
| Live | `tikora-live-v2-qec5` | `srv-dcjmkvlbedkc7386jl90` | Web service |
| Social | `tikora-social-v2-qec5` | `srv-dcjmkvlbedkc7386jl50` | Web service |
| Admin | `tikora-admin-v2-qec5` | `srv-dcjmkvlbedkc7386jl4g` | Web service |

This inventory was read from the connected Render workspace during the 2026-12-22 audit. Recheck it when services are added, renamed, or removed.

## 3. Provider variable catalog

### Supabase
- Browser/public: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ANON_KEY`
- Shared client: `TIKORA_SHARED_SUPABASE_URL`, `TIKORA_SHARED_SUPABASE_CLIENT_KEY`
- Server-only: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Automation: `SUPABASE_ACCESS_TOKEN` (GitHub Actions repository secret used by the current deployment workflows)

### LiveKit
- Browser/public: `VITE_LIVEKIT_URL`, `VITE_LIVEKIT_EGRESS_ENABLED`
- Server-only: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- Recording/egress: `LIVEKIT_EGRESS_S3_ACCESS_KEY`, `LIVEKIT_EGRESS_S3_BUCKET`, `LIVEKIT_EGRESS_S3_ENDPOINT`, `LIVEKIT_EGRESS_S3_REGION`, `LIVEKIT_EGRESS_S3_SECRET`, `LIVEKIT_RECORDING_WEBHOOK_URL`
- Current GitHub Actions workflow also expects `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` as repository secrets before it provisions Supabase Edge Function secrets.

### PayPal (Commerce only)
PayPal API hosts are pinned in server code to the official sandbox (`https://api-m.sandbox.paypal.com`) or live (`https://api-m.paypal.com`) endpoint selected by the environment. Do not define `PAYPAL_SANDBOX_API_BASE` or `PAYPAL_LIVE_API_BASE`; endpoint overrides are intentionally unsupported.
The shared server module pins sandbox traffic to `https://api-m.sandbox.paypal.com` and live traffic to `https://api-m.paypal.com`. Do not configure endpoint override variables; keeping provider hosts fixed avoids sending credentials to an untrusted endpoint.
- Sandbox: `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_CLIENT_SECRET`, `PAYPAL_SANDBOX_WEBHOOK_ID`
- Live: `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET`, `PAYPAL_LIVE_WEBHOOK_ID`
- Payouts (Supabase Edge Function secrets only): `PAYPAL_SANDBOX_PAYOUTS_ENABLED=false`, `PAYPAL_LIVE_PAYOUTS_ENABLED=false`, `PAYPAL_SANDBOX_PAYOUTS_WEBHOOK_ID`, `PAYPAL_LIVE_PAYOUTS_WEBHOOK_ID`, `TIKORA_PAYOUT_RECIPIENT_HASH_SECRET`
- Payout enable flags must remain `false` until PayPal enables Payouts for the merchant account, Tikora completes the capability-specific sandbox test and owner approval, and the payout webhook is registered. These are not Render frontend variables.
- Cash-in (Supabase Edge Function secrets only): `PAYPAL_SANDBOX_CASH_IN_ENABLED=false`, `PAYPAL_LIVE_CASH_IN_ENABLED=false`, `PAYPAL_SANDBOX_CASH_IN_WEBHOOK_ID`, `PAYPAL_LIVE_CASH_IN_WEBHOOK_ID`, and `TIKORA_PUBLIC_APP_URL` (HTTPS).
- Cash-in enable flags must remain `false` until the separate PayPal pay-in capability has passed sandbox tests, the cash-in webhook is registered, and legal/regulatory approvals are complete. Do not reuse coin-wallet checkout flags as cash-in authorization.
- Keep sandbox and live values distinct. Do not mix live credentials into preview or test services.

### NCB Jamaica eCommerce (Powertranz)
NCB's published eCommerce page identifies Powertranz as the processor for its Standard Payment Gateway and Hosted Payment Page. It lists Visa and Mastercard (and Lynk as a separate accepted payment method), tokenization, 3-D Secure, CVV2/CVC2/CID and AVS checks, recurring billing, and transaction operations including pre-authorization, capture, reversal and refund. The actual developer guide and merchant-specific integration details are supplied during NCB onboarding; do not infer API routes, authentication headers, webhook signing, terminal identifiers or environment URLs from generic NCB_* names.

- Canonical checkout integration target: the NCB-approved Powertranz Standard Gateway or Hosted Payment Page, selected with NCB/Powertranz.
- The .env.example file contains the requested NCB_* application placeholders, all disabled and non-secret. These are not a claim that the fields map one-to-one to Powertranz credentials.
- Keep all actual provider credentials in Supabase Edge Function secrets or another approved server-side secret store. Never set them on static Render sites, browser bundles, or VITE_* variables.
- Do not mark ncb-jamaica or powertranz as adapter-available, verified, or checkout-enabled until the approved technical guide is implemented, merchant credentials are provisioned, webhook verification and idempotency tests pass, and NCB authorizes production.
- P2P transfers, wallet withdrawals, and marketplace/creator payouts are separate regulated capabilities; merchant checkout approval does not authorize them.
- NCB's public application guidance lists business documentation, a formal request, NCB JMD and/or USD business accounts, and signed merchant application/agreement forms. Confirm the precise checklist and eligibility with Merchant Services.

### Additional exact-name compatibility variables found in Render
The 18-service Render key-name audit also found these exact keys. They are included in `.env.example` with safe placeholders; do not assume every service consumes every alias.

- Supabase aliases: `SUPABASE_API_URL`, `SUPABASE_PUBLIC_ANON_API_KEY`, `SUPABASE_PUBLISHABLE_API_KEY`, `SUPABASE_SECRET_API_KEY`, `SUPABASE_SERVICE_API_KEY`, `SUPABASE-JWT_SIGNING_KEY`, `SUPABASE_JWT_LEGACY_SECRET`
- MeetWave: `MEETWAVE_API_URL`, `MEETWAVE_CORS_ORIGIN`, `MEETWAVE_SUPABASE_PUBLISHABLE_KEY`
- App/gateway compatibility: `TIKORA_APP_ORIGIN`, `TiKORA_API_GATEWAY`, `TIKORA_DEPLOYMENT_REVISION`
- Frontend: `VITE_SYSTEMCARE_URL`
- Runtime and build values: `PORT`, `FRONTEND_DIST_DIR`, `RENDER_API_KEY`

The exact capitalization of `TiKORA_API_GATEWAY` and the hyphen in `SUPABASE-JWT_SIGNING_KEY` are intentional because those names are present in the live Render configuration. Prefer canonical names for new code and remove compatibility aliases only after confirming all consumers have migrated.

### Tikora application and internal services
- Runtime: `NODE_ENV`, `VITE_TIKORA_DEMO_MODE`, `VITE_TIKORA_API_ENABLED`, `VITE_TIKORA_API_URL`, `CORS_ORIGINS`
- Internal auth: `TIKORA_SHARED_SERVICE_TOKEN`, `TIKORA_API_GATEWAY_SERVICE_ROLE`, `TIKORA_API_GATEWAY_SERVICE_NAME`
- Service endpoints: `IDENTITY_SERVICE_URL`, `SOCIAL_SERVICE_URL`, `LIVE_SERVICE_URL`, `MESSAGING_SERVICE_URL`, `MEDIA_SERVICE_URL`, `COMMERCE_SERVICE_URL`, `NOTIFICATIONS_SERVICE_URL`, `MODERATION_SERVICE_URL`, `ADMIN_SERVICE_URL`
- Per-service metadata: `SERVICE_NAME`, `SERVICE_ROLE`, `TIKORA_SERVICE_TOKEN`

### Render deployment automation (GitHub Actions)
The current `.github/workflows/deploy.yml` reads these from **repository-level Actions secrets**:
- `RENDER_API_KEY`
- `RENDER_SERVICE_IDS_JSON`
- `SUPABASE_ACCESS_TOKEN`

The current `.github/workflows/configure-livekit-secrets.yml` also reads `SUPABASE_ACCESS_TOKEN`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` from repository-level Actions secrets.

Do not move these to GitHub Environments until the workflows explicitly declare the matching `environment:` and the same existing values have been securely populated and verified there. Otherwise deployment workflows can fail because environment-scoped secrets are not automatically available to jobs that do not target that environment.

## 4. Security and handling rules

1. Never commit `.env.local`, real values, tokens, private keys, or service-role credentials.
2. Never expose server-only secrets through `VITE_*` variables.
3. Keep one authoritative value per provider/environment. Do not create duplicate keys with different values to make the dashboard look organized.
4. Before changing any existing variable, record its key, owning service, environment, and consumers. Preserve its value; merge updates rather than replacing the full environment.
5. Do not rotate, regenerate, revoke, delete, or overwrite existing credentials as part of organization work.
6. Treat any credential-like value found in tracked environment files as a potential exposure. Review privately and decide on remediation separately; this organization change does not rotate or remove it.
7. Keep production and preview/test credentials separated.
8. After any approved configuration migration, verify required variable names, service health, deployment status, and relevant application integrations.

## 5. Current known limitation / migration status

The live Render audit confirmed the service-level variable names, but the connected Render operations available to this workflow do not expose Environment Group creation/linking. The GitHub connector also does not expose GitHub Environment creation or Actions secret writes. Therefore this PR organizes the source-controlled reference and safe local template; it does not claim to have created provider-side groups or moved live secrets.

Useful dashboard destinations:
- Render Environment Groups: https://dashboard.render.com/env-groups
- Render services: https://dashboard.render.com/
- GitHub Actions secrets: https://github.com/ravaunrichards/Tikora/settings/secrets/actions
- GitHub Environments: https://github.com/ravaunrichards/Tikora/settings/environments
