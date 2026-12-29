# Nightream implementation status

**Product:** Nightream  
**Host application:** TIKORA  
**Branch:** `feature/nightream-adult-platform-foundation`  
**Status:** Initial frontend foundation and account DOB/owner-gate update committed; full creator/media/LIVE production services remain undeployed.

## Implemented in this branch

- Added the Nightream feature route to the existing TIKORA application.
- Added Nightream to the organized feature directory under an Adults Only category.
- Reused TIKORA's existing authenticated session; no second auth client or credentials were introduced.
- Added a premium, responsive Nightream entry screen with explicit Yes/No age declaration.
- Selecting No exits the feature.
- Added a private date-of-birth field to account creation and an editable Date of birth section in Settings & Privacy.
- Selecting Yes checks the saved date of birth only as a preliminary eligibility calculation. A valid 18+ self-reported DOB does not grant member access; it displays a locked verification-required state until a trusted provider returns a server-verified age-assurance result. Missing and under-18 DOB values remain blocked.
- The authenticated TIKORA owner/admin role bypasses the member age gate for owner administration only. Ordinary members cannot enter based on self-reported DOB.
- DOB is self-reported account data and is not represented as independent identity verification. The full creator/media/LIVE services remain undeployed.
- Added administrator-facing notice describing the required approval dependencies.
- Added a dedicated Nightream visual stylesheet; existing TIKORA styles and services are not replaced.

## Production blockers (must remain fail-closed)

1. **Age assurance provider:** No trusted provider, contract, API credentials, server callback, or verified server-side result is connected. Self-declaration is not sufficient.
2. **Jurisdiction approvals:** Country-by-country legal review is required before access or individual capabilities are enabled. The minimum Nightream account/content eligibility age is 18+ in every region; local age-of-consent rules do not lower this platform threshold.
3. **Performer verification and consent:** Identity/adult verification, releases, collaboration consent, withdrawal and takedown workflows are not yet implemented.
4. **Moderation operations:** Human review, live intervention, incident escalation, non-consensual intimate-image response and evidence retention processes are not yet connected.
5. **Payment provider approval:** Existing TIKORA PayPal, Stripe or card configuration is not automatically approved for adult content. Do not activate adult payments until the provider approves the exact business model and merchant category in writing.
6. **LiveKit authorization:** The existing TIKORA LiveKit project may be reused, but Nightream-specific server-issued room tokens, participant eligibility, host/guest consent and moderation policies are not yet implemented.
7. **Database/storage:** No Nightream production schema, RLS policies, private storage bucket or signed-media delivery has been deployed. TIKORA's known migration-history reconciliation warning remains a hard stop for production migration changes.
8. **Creator monetization and payouts:** No adult creator cash settlement, tax, chargeback, refund or payout workflow is enabled.
9. **In-person services:** No escort booking, paid sexual-service menu, outcall/in-call arrangement, or commission on in-person sexual services is part of this implementation. Any future proposal requires jurisdiction-specific legal review and explicit product approval; do not enable it in Jamaica without written advice from Jamaican counsel.

## Architecture decisions

- Keep one TIKORA Supabase Auth identity and browser/app session.
- Store Nightream profile data separately and associate it with the same authenticated user ID.
- Use a dedicated private Nightream media bucket, separate profile imagery and server-authorized signed URLs.
- Reuse the existing LiveKit project only through server-issued short-lived tokens and Nightream-specific room policy.
- Keep Nightream provider settings and approval state separate from general TIKORA checkout settings.
- Keep all secrets server-side. No service-role key, LiveKit secret or payment secret may enter browser code.
- Keep all adult routes locked until age assurance and regional eligibility are verified server-side.

## Verification performed in this implementation pass

- Confirmed the Nightream route, navigation destination, immersive layout registration and central TIKORA sign-in requirement are present in `src/App.tsx`.
- Confirmed the age screen has separate Yes and No actions.
- Added regression coverage for admin bypass, DOB validation, 18th-birthday boundaries, missing/underage DOB handling, and editable account DOB.
- Confirmed no production migration or provider configuration was changed.
- Added static regression tests for the route and fail-closed age gate.

## Not claimed

This branch is **not** a complete adult platform, is not cleared for production adult access, does not contain an operational creator library, live adult rooms, dating, paid content, payment settlement, age verification or deployed Nightream database policies. These require the blockers above to be resolved and then tested against real provider services.

## Owner Administrator Centre visibility and age-gate update — 2026-12-28

- Added a dedicated **Nightream management** navigation entry to the private owner Administrator Centre in `administrator-portal/src/UnifiedAdminPortal.tsx`.
- The owner-only panel lists every known release gate and its current state: age assurance, jurisdiction/legal review, performer identity and consent, moderation, database/RLS/private media, LiveKit authorization, payment-provider approval, creator payouts, privacy/retention, and end-to-end testing.
- The panel explicitly reports the current **NO-GO / LOCKED** release decision. It is a truthful status register, not a claim that missing provider integrations or operational controls are already implemented.
- No production migration, provider activation, credential, or adult-access setting was changed. The existing TIKORA session and infrastructure remain unchanged.
- Added `tests/nightream-admin-visibility.test.mjs` to guard the owner navigation entry and the fail-closed status disclosures.
- The owner administrator gate bypass and preliminary member DOB eligibility check are implemented. A valid self-reported DOB now remains locked behind independent age assurance; no ordinary member access is granted. Creator/media/LIVE services remain undeployed.


## Security hardening — self-reported DOB is not age assurance

- Corrected the member gate so a valid self-reported date of birth can only pass a preliminary eligibility calculation; it no longer sets the member route to a granted state.
- Ordinary members receive an explicit verification-required screen stating that trusted, jurisdiction-approved age assurance and a valid server-side result are required. Adult media, creator profiles, galleries, dating and LIVE remain unavailable.
- The existing authenticated owner administrator bypass remains scoped to administration and does not grant ordinary members access.
- Added a regression assertion that the DOB path cannot transition ordinary members to the granted state.
- This frontend hardening does not replace a server-side authorization service. Production member access remains disabled until the provider integration and backend enforcement are implemented and deployed.

## Member-facing access shell — 2026-12-28

- Added a responsive member-facing Nightream shell for the ordinary-account flow after the preliminary DOB calculation.
- The shell presents the intended information architecture (Discover, Videos, LIVE, Creators, Connections, Learn, Library and Guides) as non-interactive locked destinations.
- Added an explicit access-locked status panel and clear explanation that self-reported DOB does not verify identity or unlock adult services.
- No adult media, creator/member records, dating discovery, LIVE rooms, payments, monetization, or member actions are exposed. The shell is presentation only and is not an authorization boundary.
- Trusted age assurance, jurisdiction eligibility and server-side authorization remain mandatory before any member feature can be enabled. Until those services exist, the shell is a locked preview, not a production adult-access grant.
- Added regression coverage for shell sections, locked state, disabled navigation semantics and responsive layout.


## Member workspace entry-flow correction — 2026-12-29

- Corrected the ordinary-member transition: a valid saved DOB that passes the preliminary 18+ account-age calculation now opens the Nightream member workspace directly instead of leaving the user on the former access-verification preview screen.
- Added a functional member navigation shell with Discover, Learn, Guides and TIKORA account settings; the Learn and Guides areas contain usable consent, boundaries, privacy and online-safety resources.
- Videos, LIVE, creator publishing, connections and private media remain explicitly restricted. The saved DOB is not described as independent age assurance and does not authorize adult media or LIVE.
- The owner administrator path remains unchanged and still opens the owner workspace.
- Added regression coverage for the post-gate workspace route, functional navigation, educational resources, shared TIKORA session and restricted service areas.
- This fixes the post-entry user experience. It does not claim that the separate adult media, creator, dating, payment or LIVE backends are production-ready.


## Administrator dual-interface switching — 2026-12-28

- Added an owner-console action to switch directly into the same Nightream member interface used by ordinary accounts.
- Added a persistent administrator-only return action inside the member interface to switch back to the owner console without signing out, re-authenticating, or losing the existing admin grant.
- The switch is a presentation/navigation mode only; it does not change the authenticated TIKORA identity or revoke/alter the server-resolved admin role.
- Admins can inspect and use all currently implemented ordinary-member workspace functions (Discover, Learn, Guides and account settings) without the member DOB gate. Non-admins do not receive the switch controls.
- Existing restricted adult media, creator, connections, library and LIVE routes remain fail-closed for every account until their independent age-assurance, legal, consent, moderation and server-side authorization controls are implemented. Admin interface switching does not override those protections.
- Added regression assertions for both directions of the switch and responsive control styling.
