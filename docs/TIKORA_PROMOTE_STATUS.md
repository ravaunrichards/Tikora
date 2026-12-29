# TIKORA PROMOTE — Implementation and Release Status

**Updated:** 2026-12-29  
**Integrated source of truth:** https://github.com/ravaunrichards/Tikora  
**Reference repository:** https://github.com/ravaunrichards/Tikora_Promote

## Implemented in the TIKORA main repository

- Replaced the old device-only promotion draft with the integrated React Promote experience.
- Connected the screen to the active TIKORA Supabase session and existing administrator role state.
- Added campaign creation through an atomic database RPC, order history and reserved Promotion Coin accounting.
- Added isolated purchased / earned / bonus Promotion Coin buckets and an immutable ledger. These balances are separate from LIVE gift coins.
- Added task catalogue, unique claims, submission/proof URL and administrator approval/rejection with server-side reward credit.
- Added optional referral code to account creation metadata and referral-link prefill on signup.
- Added per-account referral code generation, attribution, qualified referral rewards, leaderboard and 14-day signup/qualification graph.
- Added coupon redemption and administrator coupon creation.
- Added administrator queues for campaign approvals, task reviews and referral qualification.
- Added configurable task and Promotion Coin package administration.
- Added Supabase Realtime subscriptions and 30-second polling fallback.
- Added a dedicated Promote CI contract check to the main CI workflow.

## Migrations

- 240_TIKORA_PROMOTE_Foundation.sql
- 241_TIKORA_PROMOTE_Accounting_And_Referral_Attribution.sql
- 242_TIKORA_PROMOTE_Admin_Controls.sql
- 243_TIKORA_PROMOTE_Referral_Rewards_Coupons_Realtime.sql
- 244_TIKORA_PROMOTE_Admin_Queues_And_Coupons.sql

These migrations are committed but have **not** been applied to production. TIKORA's maintenance documentation records migration-history reconciliation and deliberately pending migrations. Do not use supabase db push, reset production, or bypass the existing migration release gate. Apply only through the established reconciliation/release procedure after the local migration replay passes.

## Explicitly not activated / external blockers

1. **Promotion Coin checkout:** package catalogue and administration exist, but no separate verified payment capture/webhook has been implemented. Existing LIVE gift coin checkout is intentionally not reused because that would mix two distinct balances. Package rows do not credit coins; UI checkout is disabled.
2. **External paid advertising:** campaigns are submitted for review and remain in a pending/approved state. TikTok, YouTube and other external campaign delivery is not connected to official provider APIs or account credentials. Approval in TIKORA does not launch a third-party ad.
3. **Campaign delivery analytics:** no provider metrics are fabricated. Only verified provider/TIKORA events can populate delivery.
4. **Referral click analytics:** attributed registrations and qualified referrals are persisted and graphed. Anonymous raw referral clicks are not yet collected.
5. **Task verification:** TIKORA tasks use manual review/proof submission; automated follow/view verification is not implemented. External incentivized follow/like/view/subscription exchange remains disabled.
6. **Referral reward qualification:** administrator review is required. Reward value must be configured by an authorized administrator before qualification can issue coins.

## Safety and integrity

- No third-party social passwords, cookies, OTPs or session tokens are requested.
- External promotion requires public username and/or URL; supported username-only targets resolve to public profile URLs.
- No fake followers, likes, views, comments, subscriptions or watch-time guarantees.
- Campaign spend is reserved atomically from the separate Promote wallet, bucket by bucket.
- Rejected campaigns receive a compensating refund to the original coin buckets.
- Task and referral rewards require administrator approval and are recorded in the Promote ledger.
- Admin RPCs call require_tikora_admin() server-side; frontend visibility is not the security boundary.
- Existing LIVE wallet/payment functions are not changed.

## Verification state

A new check:promote command and CI step assert the core frontend, migration, auth, accounting, admin and safety contracts. The GitHub Actions workflow must finish successfully before the build gate can be marked passed. Local migration replay and live production provider tests are not claimed here.

## Production release boundary

The feature source is committed to the main branch and the CI workflow has been triggered by the pushes. Do not describe Promote as production-ready until CI/build and the approved migration deployment path are verified. Do not enable payment checkout or external ad delivery until their providers are configured and end-to-end tested.
