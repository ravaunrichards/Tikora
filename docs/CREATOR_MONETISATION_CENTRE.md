# Creator and Monetisation Centre

## Status and implementation boundary

This document defines Phase 11 for the existing Tikora application. It is an implementation contract, not evidence that cash monetisation, recurring subscriptions, advertising settlement, brand payments or creator payouts are already operational.

The current product has Creator Studio, creator profiles, LIVE, wallet and gift infrastructure, a creator gross-gift-coin ledger, and an existing Account Centre. Existing UI disclosures explicitly state that paid subscriptions and cash payouts are not enabled. Keep those disclosures truthful until the relevant provider and end-to-end tests pass.

The production Supabase project has migration-history drift documented in `docs/MAINTENANCE_STATUS.md`. Do not push, reset, rename, replay or otherwise modify production migrations as part of this phase until the documented reconciliation process is completed and a reviewed release plan authorizes it.

## Product surfaces

Add a Creator Centre reachable from the authenticated user's account/profile navigation. It must contain:

1. Overview: creator status, content summary, follower trend, video/LIVE performance, revenue summary, outstanding tasks and monetisation eligibility.
2. Content Studio: draft, published, scheduled and archived content; schedule editing; publication state; content-level analytics.
3. Analytics: video and LIVE reports, audience growth, watch-time/retention, engagement, traffic sources and exportable date-filtered reports.
4. Audience: aggregate geography and demographic reporting only where lawful, available and privacy-threshold safe; new/returning audience and activity periods.
5. Earnings: separate gross source earnings, platform adjustments, fees, net payable, pending, available, paid, reversed and lifetime totals.
6. Monetisation: programme catalogue, eligibility checklist, applications, review status, compliance notices, suspension reasons and appeals.
7. Partnerships: creator media kit, inbound invitations, applications, campaign briefs, deliverables, disclosures, performance and settlement status.
8. Payouts: verified payout profile, supported methods, threshold and fee disclosures, payout requests, processing state, receipts and payout history.
9. Settings: creator notifications, privacy controls, report preferences and payout-profile access.

Use responsive layouts consistent with the existing Tikora design system and mobile-first navigation.

## Revenue source model

Revenue sources must remain individually identifiable:

- Eligible virtual-gift revenue (derived from approved gift settlement rules, not directly from the viewer's coin debit).
- Paid Fan Club membership.
- Paid subscriptions.
- Eligible advertising revenue share.
- Brand/campaign settlements.
- Other explicitly approved creator programmes.

Do not assume a revenue-share percentage, gift-to-cash conversion, tax rate, payout threshold, payout fee, supported payment method or regional availability. Each commercial term must be versioned, approved by an authorized administrator and effective-dated.

The existing coin catalogue and wallet are authoritative for coin packages and wallet balances. Do not duplicate, reset, reseed or change existing coin packages, prices or custom-purchase settings in this phase. Purchased coins, promotional coins, gift sender debits, creator gross gift coins, creator cash earnings and withdrawable cash are distinct accounting concepts. A coin balance is never a cash balance.

## Financial accounting invariants

- Use an append-only, double-entry or otherwise fully balanced financial ledger for cash-denominated creator earnings and settlement movements.
- Every earning, adjustment, reversal, fee and payout must reference its source event and carry a stable idempotency key.
- Never accept a client-submitted amount, currency, rate, eligibility result, provider status or payout destination as authoritative.
- Compute money using exact decimal/numeric arithmetic; never floating-point arithmetic.
- Record currency, source, gross amount, fee, adjustment, net amount, programme/rule version, effective time and settlement state.
- Do not edit or delete posted ledger entries. Correct mistakes with linked compensating entries.
- Enforce ownership and role checks in database policies and server-side functions; privileged provider secrets remain server-side.
- Reconcile provider captures/webhooks and payout events idempotently. A repeated callback must never duplicate a creator credit or payout.
- Hold, reverse or quarantine suspicious/unsettled funds under documented policy; expose a clear reason and appeal path.
- Keep an auditable administrator action trail for eligibility, rate changes, manual adjustments, payout reviews and disputes.

## Suggested data domains

Finalize names and foreign keys only after inspecting the current schema and migration history. Avoid creating duplicate concepts where an existing table or RPC already provides the authoritative record.

- Creator programme definitions and versioned commercial terms.
- Creator programme enrolments, eligibility snapshots and applications.
- Creator content schedules and publication jobs (reuse existing post/content records where possible).
- Analytics aggregates with source window, aggregation grain and freshness metadata.
- Revenue source events and source-to-creator attribution.
- Creator cash ledger accounts and immutable ledger entries.
- Revenue calculation batches and reconciliation results.
- Creator subscription products, entitlements, billing events and cancellations.
- Fan Club paid membership entitlements and settlement records (reuse existing Fan Club membership foundations).
- Advertising programme enrolments, qualified impression/view events, invalid-traffic adjustments and settlement batches.
- Brand profiles, campaign invitations/applications, contracts/terms, deliverables, disclosures and settlement records.
- Payout profiles, verification state, payout requests, provider transfer references and payout events.
- Compliance cases, decisions, appeals and administrator audit events.

Use existing auth users, creator profiles, posts, LIVE rooms, gift events, wallet transaction records, verification records, Fan Club foundations and admin audit infrastructure wherever they are already authoritative.

## API and authorization boundaries

Prefer narrowly scoped Supabase RPCs and Edge Functions for state-changing financial workflows. At minimum, design authenticated operations for creator dashboard reads, analytics reads, schedule management, programme application, partnership workflow, payout-profile onboarding, payout request submission, payout status reads and appeals.

Server-only operations include rate/term publication, eligibility decisions, settlement calculation, ledger posting, provider webhook verification, payout initiation, reversals, manual adjustments and compliance administration.

Row-level security must ensure creators can read only their own private earnings, applications, payout details and partnership records. Public profile/media-kit fields must be explicitly allow-listed. Admin access must be role-gated and audited. Never expose service-role keys or provider credentials to the client.

## Scheduling and analytics

Scheduling must use an explicit timezone, persisted UTC execution time, publication state, retry policy and idempotent job key. Prevent duplicate publishing on retries. Respect the existing content audience/privacy rules and moderation state.

Analytics must document event definitions and aggregation windows. Distinguish views from unique viewers, gross watch time from average watch duration, concurrent LIVE viewers from total LIVE viewers, and estimated from finalized earnings. Use minimum cohort sizes and suppress sensitive demographic breakdowns. Label delayed or estimated data with its freshness and calculation status.

## Eligibility and compliance

Eligibility rules are programme-specific, versioned and configurable. Possible inputs include minimum age, country/region, account standing, original-content status, qualified views, follower thresholds, identity/payment verification and policy history. Do not hard-code TikTok's private thresholds or imply that another platform's rules apply to Tikora.

Provide application, manual/automated review, approval, rejection with reason, renewal, suspension, reinstatement and appeal states. Keep an immutable decision history. Regional availability and legal/tax requirements must be reviewed before activating a programme or payout route.

## Payout safety

Payout onboarding must verify the creator's identity and payout destination through an approved provider or documented compliant process. Display supported currencies, countries, minimums, fees, timing and tax requirements only when confirmed by the provider and legal policy.

Payout requests must be created server-side against available settled cash, locked against concurrent withdrawal, checked for holds and minimums, and processed through an idempotent provider workflow. Store provider references and masked destination details only. Do not store card PAN, CVV, bank login credentials or unnecessary identity-document copies. A failed payout must return to a reconciled state without duplicating funds.

## Delivery and acceptance sequence

1. Inspect current React routes/components, Supabase schema, Edge Functions, RLS, existing creator gift ledger, wallet/payment flows, Fan Club foundations, admin roles and CI checks.
2. Produce a schema map and reuse/extension plan before writing migrations.
3. Implement the read-only Creator Centre shell and dashboard using real available data; show explicit unavailable/estimated states rather than mock earnings.
4. Implement publishing/scheduling and analytics against existing content/event records.
5. Implement versioned monetisation programmes, eligibility and applications.
6. Implement the cash ledger and revenue settlement only after financial invariants, commercial terms and migration sequencing are reviewed.
7. Implement subscriptions, advertising and brand settlement only with their real provider/business workflows and idempotent event processing.
8. Implement payout onboarding and transfers only after provider availability, Jamaica/regional support, compliance and end-to-end sandbox verification are established.
9. Add focused automated checks, RLS/security tests, webhook replay tests, concurrency tests, ledger balance/reconciliation tests, responsive UI tests and full build/typecheck/test runs.
10. Update documentation and environment templates without changing live credential values. Open a reviewed pull request; do not merge or deploy until all checks and required approvals pass.

## Acceptance criteria

- Existing coin packages, wallet balances, gift progression and LIVE gifting remain unchanged.
- Existing gift-coin totals are not misrepresented as withdrawable cash.
- No fabricated earnings, audience metrics, eligibility or payout statuses appear.
- Every displayed metric identifies its period and whether it is estimated or finalized.
- Creators cannot read or modify another creator's private financial data.
- Financial mutations are server-authoritative, idempotent, auditable and reconcilable.
- Subscription, advertising, brand and payout features remain visibly unavailable until their full workflows are verified.
- Production migration drift is reconciled before any hosted schema change.
- CI, typecheck, build, focused tests and security checks pass before merge/deploy.
