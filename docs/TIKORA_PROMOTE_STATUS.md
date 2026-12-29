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

These migrations were applied to the production Supabase project on 2026-12-29 after checking that the prerequisite admin audit table, admin guard, auth schema and Realtime publication existed. Supabase recorded the following hosted versions:
- 20261229221122 — tikora_promote_foundation
- 20261229221127 — tikora_promote_accounting_and_referral_attribution
- 20261229221132 — tikora_promote_admin_controls
- 20261229221137 — tikora_promote_referral_rewards_coupons_realtime
- 20261229221140 — tikora_promote_admin_queues_and_coupons

The canonical migration manifest has been reconciled to these exact hosted versions. The SQL migration files remain in numbered source form and are materialized by the repository migration bridge. Do not reapply the standalone reference copies from Tikora_Promote.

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

A new check:promote command and CI step assert the core frontend, migration, auth, accounting, admin and safety contracts. Main CI run 52627426222 (run #4284) passed on the current deployed main commit `0ff6214b8ce2049638a06009cd55ca7830ab64ed`; Android and website delivery run 52627425817 (run #3659) also passed on that same commit. The Promote documentation/contract CI run 52626174437 (run #4281) and delivery run 52626174468 (run #3656) passed on the preceding docs commit. Standalone repository CI run 52626095692 (run #13) passed `npm install` and `npm run build` on `cd8757126fbebe99e8100091ba05b9b60f37137b`. Production schema and privilege checks confirmed all Promote tables exist with RLS enabled and no direct anon/authenticated table mutation privileges. External payment and advertising provider workflows have not been integrated or live-tested.

## Production release boundary

The integrated feature gate `VITE_TIKORA_PROMOTE_ENABLED=true` is set on the TIKORA Render static frontend. Render's current live deployment is `dep-dcq398vlot8c73euut0g` on commit `0ff6214b8ce2049638a06009cd55ca7830ab64ed`; the service remains active and the earlier Promote-era deploy was superseded. The current deployed commit is the repository `main` HEAD. The manifest-reconciliation commit `3a11fbc6d3a17b46c93266d3838efbb7a142c4b6` passed main CI and Android/website delivery CI. The standalone repository has now been scaffolded with the shared feature source, authentication shell, migration references and CI. Standalone CI run 52625604970 passed (npm install and production build). A separate Render static site could not be provisioned because the connected Render Hobby tier has reached its 25-service limit; no existing service was deleted or altered to make room.

Do not enable Promotion Coin checkout or external ad delivery until the corresponding provider integration, webhook verification, and end-to-end tests exist. The integrated Promote module is enabled for its supported native workflows; that does not mean the entire Promote product, payments or external campaign delivery are fully production-ready.


## Standalone deployment limitation

Render rejected creation of the separate `tikora-promote` static site with HTTP 400: the connected Hobby tier is limited to 25 services. The standalone repository is independently buildable and its CI passes, but it does not yet have its own public production URL. The existing TIKORA integrated route remains deployed. A Render plan with capacity or an explicitly authorized alternate hosting target is required to publish the standalone URL.

The standalone app uses the same Supabase project and credentials, but it is a separate browser origin; a user may need to authenticate again on the standalone host until a shared custom-domain session strategy is configured.


## Initial programme configuration

The production schema is active, but no initial paid packages or task campaigns were seeded because the supplied references do not define a verified Promotion Coin recharge catalogue and do not specify TIKORA-native task destinations/rewards. The production configuration audit returned:
- Active Promotion Coin packages: 0
- Active Earn Coins tasks: 0
- Referral reward setting: 0 coins
- Provisioned user Promote wallets: 0 (wallets are created on first use)

This is fail-closed: it avoids inventing prices, granting unapproved rewards or presenting external engagement packages as guaranteed delivery. An authorized TIKORA administrator must create the approved package catalogue, native task destinations/rewards and referral reward amount in the Promote Admin Centre before users can earn/recharge from those catalogues. No checkout can credit purchased coins until payment capture and webhook verification are connected.
