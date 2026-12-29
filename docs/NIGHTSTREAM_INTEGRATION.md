# Nightstream integration

Nightstream is a separate standalone creator and livestreaming product. It does not rename, embed, or modify TIKORA LIVE or Nightream.

## Shared platform identity and owner access
Nightstream uses the existing TIKORA Supabase Auth project and session. The owner administrator is resolved from the existing public.tikora_admins table using the super_admin role. The production database was inspected and currently contains one super_admin assignment. Nightstream does not create a duplicate owner allowlist or a second login system.

All non-administrator users must have a current trusted 18+ age-assurance record with a jurisdiction approval, verified timestamp, and future expiry before accessing any Nightstream data. Missing, expired, rejected, pending, or unverifiable results fail closed. The age-assurance provider and signed callback are not yet integrated, so ordinary user access remains locked.

## Database source of truth
The canonical additive Nightstream migrations are sequences 245 and 246, following the five existing TIKORA PROMOTE migrations 240–244:
- 245_Nightstream_Core.sql — Nightstream profiles, creator profiles, media metadata, LIVE rooms, participant permissions, chat, reports, audit events, RLS, and access helper functions.
- 246_Nightstream_Private_Media.sql — private Nightstream media bucket and object-level storage policies.

These migrations are part of the TIKORA migration manifest and must be materialized using the existing migration tooling. Do not run Supabase CLI migration commands directly from the Nightstream repository. Do not reset the shared database or replay prior migrations. The production project has an established migration history and history-only markers; use the canonical manifest workflow.

## Backend Edge Functions
The Nightstream access resolver, room controller, and LiveKit token issuer are deployed from the canonical TIKORA Supabase repository so they reuse the existing shared LiveKit provider configuration and secrets. The Nightstream standalone repository contains the frontend and product documentation, not duplicate Supabase function source.

## LIVE isolation
Nightstream uses separate room keys with an ns- prefix, Nightstream-specific membership, room lifecycle controls, and short-lived server-issued LiveKit tokens. Existing TIKORA LIVE rooms, tables, and policies remain unchanged. A Nightstream room is discoverable only after the backend verifies that the authorized host is connected to LiveKit.

## Current release limitations
Age assurance provider callbacks, jurisdiction review, creator verification and release workflow, media processing and signed delivery, moderation case operations, complete member-facing chat/video/discovery workflows, and production service deployment are not yet verified. Payments remain disabled pending written provider approval.

The three Nightstream Edge Functions are explicitly allowlisted in `supabase/functions/deploy-manifest.json`, so the existing production backend release hook deploys them after the canonical migrations have passed the remote dry-run and apply checks.

## Trusted 18+ age assurance
Nightstream uses Yoti Age Verification Service (OVER 18, document scan with automated authenticity and passive liveness) as the provider adapter. Provider API keys remain server-side: `YOTI_AGE_API_KEY` and `YOTI_AGE_SDK_ID`. Configure `NIGHTSTREAM_APP_URL`, `NIGHTSTREAM_AGE_VERIFICATION_VALIDITY_DAYS`, `NIGHTSTREAM_BLOCKED_JURISDICTIONS`, `NIGHTSTREAM_JURISDICTION_POLICY_APPROVED=true`, and `NIGHTSTREAM_ALLOWED_JURISDICTIONS=GLOBAL` only after owner/legal review. Without provider credentials or the explicit jurisdiction-policy approval, non-admin access remains locked. Yoti notifications are verified with the provider's published RSA-PSS public key, and sequence-number replay protection is stored without retaining identity documents or raw evidence.
