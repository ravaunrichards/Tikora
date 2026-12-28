# Nightream product and engineering specification

## Product definition

Nightream is TIKORA's integrated 18+ adult creator entertainment, live entertainment, social connection and sexual-wellness education feature. It has a distinct visual identity and separate Nightream profile/media/privacy settings while sharing TIKORA authentication and approved infrastructure.

## Experience areas

1. **Discover:** verified adult creator discovery, editorial collections, search and category filters.
2. **Creator profiles:** independent Nightream display name, avatar, cover, biography, approximate location, visibility, profile sections, verified status and creator links.
3. **Media library:** creator-owned or properly licensed photos/videos, public/private albums, subscription entitlements, watermarking, signed delivery, takedowns and copyright controls.
4. **Live entertainment:** host/guest rooms, waiting room, explicit guest approval, camera/microphone permissions, moderators, chat, audience controls, emergency stop and room reporting.
5. **Social connections:** opt-in adult dating, mutual matching, private messaging, block/report, safety prompts and approximate-location discovery.
6. **Sex education:** clinically reviewed anatomy, reproductive health, consent, contraception, STI prevention, fertility, pregnancy, childbirth, postpartum care and sexual wellness.
7. **Wellness catalogue:** safety-reviewed products with manufacturer, material, use/care instructions, warnings and country availability.
8. **Safety centre:** age verification, performer identity checks, consent/release management, reporting, appeals, privacy, takedowns and incident response.
9. **Creator business:** memberships, tickets, tips and digital gifts only after payment-provider approval; transparent fees, refunds, chargebacks, tax records and payout reconciliation.
10. **Administrator Centre:** least-privilege roles, regional switches, verification queues, content review, live incident controls, reports, provider approvals, financial reconciliation and immutable audit events.

## Required trust and safety rules

- Minimum user and performer age: 18+ everywhere.
- A Yes/No declaration is only a first gate; a Yes answer never proves age.
- Age verification must be provided by an approved age-assurance service and verified server-side. Fail closed for unknown, expired, rejected or unverifiable results.
- Verify every performer and every live guest before adult access. Obtain documented, specific, revocable consent and distribution rights for every participant and asset.
- Prohibit all sexual content involving minors, coercion, trafficking, non-consensual imagery, hidden-camera content, impersonation/deepfake intimate content and unlawful material.
- Provide rapid reporting, emergency live termination, content preservation for lawful investigations, appeal handling and documented takedown service levels.
- Do not expose legal names, phone numbers, WhatsApp contacts, exact addresses, identity documents, DOB or GPS by default. Keep verification evidence in a restricted provider vault; store only minimum status/reference metadata.
- Do not make absolute anti-screenshot promises. Use access control, watermarking, signed URLs and incident response.
- No paid in-person sexual-service marketplace or escort booking is included. The Atlas Escorts reference may inform general directory UX only; it is not a source for copied profiles, images, listings or service transactions. Any future real-world services require local legal advice and approval before development or activation.

## TIKORA integration contract

- Use the existing TIKORA Supabase project and Auth session. Never create a duplicate login system.
- Create a Nightream-specific profile keyed to the same `auth.users.id`; do not overwrite TIKORA's canonical profile/avatar.
- Keep Nightream avatar, cover, galleries, preferences and profile layout independent.
- Reuse the existing LiveKit project only through server-side token issuance, short TTLs, eligibility checks and room namespaced for Nightream.
- Keep Nightream payment configuration separate and disabled until the exact adult business model is accepted by the provider in writing.
- Never expose service-role keys, LiveKit API secrets, provider credentials or private media URLs in the browser.
- Preserve existing TIKORA modules and integrations.

## Proposed data domains (not deployed)

- `nightream_profiles`: public-safe creator/member profile fields and visibility.
- `nightream_age_assurance`: minimal provider reference, status, jurisdiction, verification timestamp and expiry; no document images or raw identity payloads.
- `nightream_performer_verifications`: restricted review state and audit references.
- `nightream_consent_records`: asset/room-specific participant releases, scope, revocation and retention metadata.
- `nightream_media_assets`: owner, asset type, rights/consent state, moderation state, audience and storage object key.
- `nightream_live_rooms` and `nightream_live_participants`: server-managed room lifecycle, verified participant eligibility and consent.
- `nightream_reports`, `nightream_moderation_actions`, `nightream_takedown_requests`: case management and audit history.
- `nightream_region_policies`: feature-by-feature regional allow/deny decisions and legal review metadata.
- `nightream_creator_entitlements`, `nightream_transactions`, `nightream_payout_ledger`: only after written provider approval and full financial controls.

All tables require RLS. Public profile reads must return only explicitly public fields. Private media and verification records must never be directly queryable by other users. Financial balances must be ledger-derived and changed only by trusted server functions. Admin actions must be role-checked server-side and audited.

## Release gates

1. Approve product scope and legal matrix.
2. Contract and integrate age assurance; test verified, rejected, expired, unknown and provider-outage cases.
3. Implement migrations after reconciling TIKORA's hosted migration history; test on a disposable Supabase stack before production.
4. Implement RLS and storage tests, including cross-user denial.
5. Implement performer verification, consent and takedown workflow.
6. Implement server-authorized LiveKit rooms and adversarial guest tests.
7. Obtain written processor approval before enabling any paid adult functionality.
8. Run security, privacy, accessibility, mobile, load and incident-response exercises.
9. Enable features per jurisdiction only after compliance sign-off.
