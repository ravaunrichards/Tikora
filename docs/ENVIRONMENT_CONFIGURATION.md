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

| Logical area | Render service | Service ID |
|---|---|---|
| Website | `tikora-main` | `srv-dcjnccks728c738vrki0` |
| Moderation | `tikora-moderation-v2-qec5` | `srv-dcjmkvlbedkc7386jlb0` |
| Commerce | `tikora-commerce-v2-qec5` | `srv-dcjmkvlbedkc7386jl5g` |
| Media | `tikora-media-v2-qec5` | `srv-dcjmkvlbedkc7386jl8g` |
| API gateway | `tikora-api-gateway-v2-qec5` | `srv-dcjmkvlbedkc7386jl80` |
| Notifications | `tikora-notifications-v2-qec5` | `srv-dcjmkvlbedkc7386jl70` |
| Messaging | `tikora-messaging-v2-qec5` | `srv-dcjmkvlbedkc7386jl7g` |
| Identity | `tikora-identity-v2-qec5` | `srv-dcjmkvlbedkc7386jl60` |
| Live | `tikora-live-v2-qec5` | `srv-dcjmkvlbedkc7386jl90` |
| Social | `tikora-social-v2-qec5` | `srv-dcjmkvlbedkc7386jl50` |
| Admin | `tikora-admin-v2-qec5` | `srv-dcjmkvlbedkc7386jl4g` |

A preview website service also exists: `tikora-web-v2-preview`. Confirm whether it is still required before changing or removing it.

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
- Sandbox: `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_CLIENT_SECRET`, `PAYPAL_SANDBOX_API_BASE`, `PAYPAL_SANDBOX_WEBHOOK_ID`
- Live: `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET`, `PAYPAL_LIVE_API_BASE`, `PAYPAL_LIVE_WEBHOOK_ID`
- Keep sandbox and live values distinct. Do not mix live credentials into preview or test services.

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
