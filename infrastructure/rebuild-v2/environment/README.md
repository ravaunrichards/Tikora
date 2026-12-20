# Tikora environment configuration — 11 Render services

This configuration is based on the current Tikora repository implementation, the
existing Render resources, the current Supabase project, and the provider references
already present in the project. It deliberately does not invent credentials or add
unused providers.

## Resource inventory

The current Render workspace has **10 Node backend web services plus 1 static website**.
The ten backend services are V2 preview resources, currently on Render's Free plan;
they are not yet production-sized deployments. The static website is
`tikora-web-v2-preview`. The current backend Blueprint is
`Tikora Clean Slate V2 Preview` and manages the ten backend services.

| # | Render service | Role | Configuration |
|---:|---|---|---|
| 1 | `tikora-api-gateway-v2-qec5` | API gateway | Shared group + gateway URLs + CORS |
| 2 | `tikora-identity-v2-qec5` | Identity | Shared group + role/name |
| 3 | `tikora-social-v2-qec5` | Social | Shared group + role/name |
| 4 | `tikora-live-v2-qec5` | Live | Shared group + role/name |
| 5 | `tikora-messaging-v2-qec5` | Messaging | Shared group + role/name |
| 6 | `tikora-media-v2-qec5` | Media | Shared group + role/name |
| 7 | `tikora-commerce-v2-qec5` | Commerce | Shared group + role/name |
| 8 | `tikora-notifications-v2-qec5` | Notifications | Shared group + role/name |
| 9 | `tikora-moderation-v2-qec5` | Moderation | Shared group + role/name |
| 10 | `tikora-admin-v2-qec5` | Admin | Shared group + role/name |
| 11 | `tikora-web-v2-preview` | Vite static website | Public frontend variables only |

## Shared Render Environment Group

The backend Blueprint defines and links one group named `tikora-core-shared` to
all ten backend services. It contains:

| Key | Value/source | Secret? |
|---|---|---|
| `NODE_ENV` | `production` | No |
| `TIKORA_SHARED_SUPABASE_URL` | Existing project URL: `https://wqakxkumflxptmhwktoz.supabase.co` | No |
| `TIKORA_SHARED_SUPABASE_CLIENT_KEY` | Existing public Supabase anon key; replace with an `sb_publishable_...` key when the project migrates | Public key, not secret |
| `TIKORA_SHARED_SERVICE_TOKEN` | Render generates one random value with `generateValue: true`; shared by all ten backends | **Secret** |

The runtime now prefers these shared names and retains the existing
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `TIKORA_SERVICE_TOKEN` names as
migration fallbacks. This avoids breaking the currently configured services while
the Blueprint adds the group. Do not rotate or remove the legacy token until the
new group has been applied and all ten services pass readiness and gateway checks.

## Per-service settings

Every backend keeps its own `SERVICE_ROLE` and `SERVICE_NAME`. These must not be
shared because they identify the process role. The API Gateway additionally needs
the nine downstream `*_SERVICE_URL` values and a strict `CORS_ORIGINS` allowlist.
The exact current service URLs and copy-ready values are in
`backend-services.env.example`.

The static website is deliberately excluded from `tikora-core-shared`. Its four
existing frontend keys are public: `VITE_SUPABASE_URL`,
`VITE_SUPABASE_ANON_KEY`, `VITE_TIKORA_API_URL`, and `VITE_LIVEKIT_URL`.
See `web-frontend.env.example`. Never link a backend secret group to this site.

## Provider credentials and correct storage

The Node services call Supabase using the caller's bearer JWT and the public client
key so Supabase Row Level Security remains in force. Privileged provider actions
continue through the existing Supabase Edge Functions:

- LiveKit: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
- PayPal Sandbox: sandbox client ID/secret, sandbox API base, sandbox webhook ID.
- PayPal Live: live client ID/secret, live API base, live webhook ID.
- Supabase Management API: optional `SUPABASE_MANAGEMENT_API_TOKEN`, only if the
  Admin Centre functions require it.

Put those provider secrets in **Supabase Dashboard → Edge Functions → Secrets**,
not in Render's backend group, the static site, or GitHub. The placeholder template
is `supabase-edge-functions.env.example`. Supabase-hosted functions inject their
standard Supabase runtime credentials; do not duplicate them unnecessarily.

## Intentionally not added

- No Supabase service-role/secret key in Render Node services.
- No PayPal client secret or LiveKit API secret in Render.
- No `JWT_SECRET`: Supabase Auth verifies user sessions.
- No `DATABASE_URL`: this runtime uses Supabase REST/Edge Functions, not a
  separately configured Render Postgres connection.
- No Redis, S3, Cloudinary, Stripe, SMTP, or other provider keys without an
  implemented consumer in this branch. LiveKit Egress remains disabled until its
  storage/egress configuration is implemented and verified.

## Apply order

1. Review the Blueprint plan for the new `tikora-core-shared` group and its ten
   backend links.
2. Approve the plan only after confirming it updates the ten existing qec5 services
   and does not create replacements or alter production services.
3. Wait for all ten deploys to finish; verify `/health`, `/ready`, and the
   gateway's `/v1/platform/status`.
4. Confirm the new shared token is used by every backend before removing legacy
   per-service token variables.
5. Keep the static site's public variables separate. Keep provider credentials in
   Supabase Edge Function Secrets.
6. Do not call this production-ready until the preview/free-plan resources are
   moved to appropriate paid capacity, domain/CORS settings are finalized, and
   all domain workflows (especially messaging, media, moderation and admin) are
   implemented and tested.

Never commit populated `.env` files. The files in this directory are templates
only; values beginning with `__` must be replaced or generated in the relevant
provider dashboard.
