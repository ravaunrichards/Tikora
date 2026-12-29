# Nightstream integration

Nightstream is a separate standalone 18+ creator and livestreaming product. It does not rename, embed, or modify regular TIKORA LIVE or Nightream. Its frontend is maintained in the standalone Nightstream repository; its backend uses the existing TIKORA Supabase project and shared LiveKit provider.

## Shared identity and owner access
- Nightstream reuses the existing TIKORA Supabase Auth session; no second login or Auth project is created.
- The owner administrator is resolved from public.tikora_admins where role = super_admin. The production database currently has one super_admin assignment.
- That owner administrator bypasses the Nightstream age gate at all times and can access all Nightstream sections and moderation controls.
- Every other account is blocked from all Nightstream sections and data until a current trusted 18+ decision and owner-approved jurisdiction policy are recorded.
- These rules apply only to Nightstream; TIKORA LIVE and Nightream policies are unchanged.

## Canonical database migrations
The additive Nightstream migrations are sequences 245–248:
- 245_Nightstream_Core.sql — separate Nightstream profiles, creator profiles, media metadata, LIVE rooms, participants, chat, reports, audit events, RLS and access helpers.
- 246_Nightstream_Private_Media.sql — private media bucket and object-level storage policies.
- 247_Nightstream_Age_Assurance_Provider_Events.sql — provider event ID/sequence replay protection and decision metadata.
- 248_Nightstream_Creator_Follows.sql — eligible-user follow graph restricted to approved creators.

Do not run Supabase CLI migration commands from the standalone Nightstream repository. Use the canonical TIKORA manifest and release tooling. Do not reset the shared production database or replay prior migrations.

## Backend Edge Functions
Five Nightstream Edge Functions are source-controlled and allowlisted in the canonical TIKORA repository:
1. \`nightstream-access\` — owner bypass and fail-closed member age gate.
2. \`nightstream-admin-control\` — owner-only audited report, creator, media, chat and participant moderation.
3. \`nightstream-age-assurance\` — Yoti session creation, server-side result refresh and signed notification verification.
4. \`nightstream-livekit-token\` — short-lived LiveKit tokens with Nightstream membership, age, consent and host-presence checks.
5. \`nightstream-room-control\` — room lifecycle, viewer/guest requests, host approval, consent and participant connection checks.

These functions reuse the existing TIKORA Auth and LiveKit configuration. No separate LiveKit project or provider secrets are introduced. The owner administrator is protected from participant removal; the room host must end their room rather than be removed.

## LIVE and member workflows
The standalone Nightstream frontend includes public LIVE discovery, creator directory and follow/unfollow, private media upload/library with owner-controlled public/private visibility, creator applications, separate profile/privacy settings, room-scoped chat, and the owner moderation centre. LIVE supports host broadcasts, public viewers, host-approved guest-stage requests, explicit per-invitation guest consent, guest camera/microphone publishing, and room end controls. Viewer and guest token issuance rechecks that the host remains connected. Direct messaging and video transcoding/processing are not included in this LIVE-focused release; media remains private until moderation approval.

## Trusted 18+ age assurance
The provider adapter uses Yoti Age Verification Service with an OVER 18 Doc Scan session, AUTO document authenticity and PASSIVE liveness. The server checks the completed session's exact configuration and signed RSA-PSS notification, enforces monotonically increasing provider event sequences, and stores only the decision metadata rather than identity-document images.

Required Supabase Edge Function secrets:
- \`YOTI_AGE_API_KEY\`
- \`YOTI_AGE_SDK_ID\`
- \`NIGHTSTREAM_APP_URL\`
- \`NIGHTSTREAM_AGE_VERIFICATION_VALIDITY_DAYS\`
- \`NIGHTSTREAM_JURISDICTION_POLICY_APPROVED=true\`
- \`NIGHTSTREAM_ALLOWED_JURISDICTIONS=GLOBAL\`

The current policy is an owner-approved GLOBAL policy; it does not perform IP-based country detection. Do not enable it until Jamaican privacy/legal review, Yoti provider onboarding and the operator's jurisdiction decision are complete. Until then, every non-owner-admin remains locked.

## Production release gate — NOT YET DEPLOYED
Production Supabase migration history currently ends at 239. The canonical manifest already contains TIKORA PROMOTE migrations 240–244, and Nightstream adds 245–248. The standard production release hook applies every missing manifest migration in order. A Nightstream release therefore also applies the unrelated PROMOTE financial/rewards migrations 240–244. Explicit owner approval of that combined production scope is required before merging/deploying.

The Render account currently has Tikora and Tikora_Backup projects but no Nightstream service. The Nightstream Render blueprint has auto-deploy disabled, SPA callback rewrites, baseline security headers and immutable asset caching. The owner must confirm the target Render project and provide the shared TIKORA publishable frontend configuration before creating the service.

No production Nightstream migrations, Edge Functions or Render service are claimed as deployed. The companion implementation PR is https://github.com/ravaunrichards/Tikora/pull/726. Payments remain disabled; no processor approval or payment activation is claimed.
