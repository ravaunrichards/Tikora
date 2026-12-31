# TIKORA legal, privacy and Google Play readiness register

**Review date:** 2026-12-31  
**Status:** Engineering readiness register — not legal advice and not a substitute for counsel or Play Console review.

## Required public-facing policy set

Before enabling user-generated content (UGC) creation or submitting TIKORA to Google Play, publish and link the approved versions of:

1. Terms of Use / Terms of Service.
2. Privacy Policy and Data Safety disclosures.
3. Community Guidelines / Acceptable Use Policy.
4. Child Safety Standards and CSAE/CSAM prohibition.
5. Reporting, moderation, enforcement and appeals policy.
6. Copyright / intellectual-property complaint procedure.
7. Virtual Coins, gifts, payments, refunds and chargebacks policy.
8. Account suspension, deactivation, deletion and retention policy.
9. Live-streaming and real-time interaction safety rules.
10. Age-restricted feature rules, including module-specific restrictions.

Drafts created in this branch: [Terms of Use framework](legal/TERMS_OF_USE_DRAFT.md), [Community Guidelines](legal/COMMUNITY_GUIDELINES_DRAFT.md), and [Child Safety Standards](legal/CHILD_SAFETY_STANDARDS_DRAFT.md). They contain explicit placeholders and are not publishable yet. The final documents must accurately describe actual product behaviour, the controller identity and contact details, data categories, purposes, lawful bases, recipients/processors, international transfers, retention, user rights, deletion exceptions and complaint routes. Do not publish placeholder contact details or claim controls that are not deployed.

## Google Play UGC requirements

TIKORA is a social platform with user-generated posts, media, messages and LIVE features. Google Play's UGC policy requires robust, effective and ongoing moderation. It requires users to accept Terms of Use/user policy before creating or uploading UGC, defines and prohibits objectionable content, and requires appropriate ongoing moderation.

The in-app experience must provide separate, clear and readily accessible actions to:
- Report objectionable content.
- Report a user/account.
- Block another user.

The controls must be available where the UGC appears, not only in a single inbox. Moderation operations must review reports and take timely, appropriate action. TIKORA's existing inbox account-report and block controls are useful foundations, but the full content-level report/block coverage across all content surfaces has not yet been verified.

Official references:
- Google Play User-Generated Content policy: https://support.google.com/googleplay/android-developer/answer/9876937
- Google Play moderation guidance: https://support.google.com/googleplay/android-developer/answer/12923286

## Child Safety Standards

As a declared Social app, TIKORA is within the Google Play Child Safety Standards policy scope regardless of whether the app is marketed to children or has an age gate. The policy requires:

- Public standards explicitly prohibiting child sexual abuse and exploitation (CSAE).
- An in-app mechanism for user feedback/reporting.
- Appropriate action on CSAM after actual knowledge, including removal and escalation/reporting as required.
- Compliance with applicable child-safety laws.
- A designated child-safety point of contact able to respond to Google Play and explain enforcement procedures.

Before Play submission, assign and publish the child-safety contact, approve the standards, document escalation and evidence-handling procedures, train the responsible staff, and verify an operational response route. Never use self-reported age as proof of identity or trusted age assurance.

Official references:
- Google Play Child Safety Standards: https://support.google.com/googleplay/android-developer/answer/14747720
- Google Play Child Endangerment policy: https://support.google.com/googleplay/android-developer/answer/9878809

## Render database release connection

The Render backend release runner initially attempted the direct Supabase database host and failed because the Render network cannot reach the required IPv6 route. The attempt failed before database writes. The additive migration was applied through the Supabase management connection, and the approved Edge Function is active. The merged Render release runner (PR #743) now requires `SUPABASE_DB_POOLER_URL` and validates that it targets this project's Supabase Session Pooler on port 5432. The owner must add the actual Session Pooler connection string as a secret in the Render `tikora-backend-v2-tgs5` service environment before the guarded Render migration runner can complete future releases. Do not paste the database password into chat or commit it to the repository.

## Account deletion

Google Play requires an app that supports account creation to provide a readily discoverable in-app account deletion path and an external web resource where users can request deletion. Freezing or deactivating an account is not deletion. Necessary retention for security, fraud prevention or legal compliance must be clearly disclosed.

TIKORA's in-app account deletion flow and `delete-tikora-account` Edge Function exist. A production FK audit found 61 `NO ACTION`/`RESTRICT` references across `auth.users` and `profiles`. Migration 250 is now applied in production at version `20261231061645`, and Edge Function version 197 is active with `verify_jwt=true`; the service-role-only preflight blocks known restrictive references before media cleanup. This prevents partial media deletion when retained records would block the hard delete, but it does not provide the required retention/anonymization workflow. The repository audit did not find a dedicated external account-deletion web route. The external deletion-request URL and production reachability are missing. Production has nine storage buckets, but the current deletion function only cleans four prefixes in `tikora-media`; the other eight buckets need a documented per-asset deletion or lawful-retention rule. Complete module-data deletion/retention handling and legal retention exceptions must be implemented/tested and entered into Play Console. A successful in-app deactivation must never be represented as completed deletion.

Official references:
- Google Play account deletion requirements: https://support.google.com/googleplay/android-developer/answer/10144311
- Account deletion implementation guidance: https://support.google.com/googleplay/android-developer/answer/13327111

## Google Play billing

For Play-distributed Android apps, Google Play Billing is generally required for digital goods and services sold in-app, including virtual currency and subscriptions, unless a specific policy exception or eligible alternative-billing programme applies to the developer, product and region.

TIKORA's web checkout providers (including PayPal and WiPay) do not automatically authorize external checkout for digital coins or gifts inside the Play-distributed Android app. Implement and verify Google Play Billing for affected Android digital purchases, or document the exact applicable policy exception before release. Keep web and Android payment routing separate where required. Do not silently change existing web checkout. The current repository package and file-tree audit found no Google Play Billing / in-app purchase dependency or Android billing integration. Therefore Android digital-goods billing is an implementation gap, not a verified capability.

Official references:
- Google Play Payments policy: https://support.google.com/googleplay/android-developer/answer/9858738
- Payments policy overview: https://support.google.com/googleplay/android-developer/answer/10281818

## Jamaica Data Protection Act, 2020

TIKORA's Jamaica-facing processing must be assessed against the Data Protection Act, 2020 and the Data Protection Regulations, 2024. The Office of the Information Commissioner (OIC) states that data controllers processing personal data must register, comply with the eight data-protection standards, and submit a Data Protection Impact Assessment within 90 days after the end of each calendar year. DPO appointment depends on the statutory criteria, including public-authority status, a Commissioner's notice, or processing sensitive personal data, conviction data or personal data on a large scale.

The Act requires reporting a contravention of the data-protection standards or a security breach affecting or potentially affecting personal data to the Commissioner within 72 hours after awareness. Affected data subjects must also be notified in accordance with the Act and Regulations. TIKORA needs a documented incident-response process with a 72-hour legal escalation clock, evidence preservation, impact assessment and notification decision log.

Owner/legal actions required:
- Confirm the legal identity of the data controller and prepare/complete OIC registration. As of 2026-12-31, the OIC website displays a temporary pause in registration for the current registration year; monitor the official portal for reopening. This pause is an administrative blocker, not an exemption from the Act.
- Obtain Jamaican counsel's advice on TIKORA's controller/processor roles and the scope of sensitive data processing.
- Determine whether a Data Protection Officer is legally required and appoint one if so.
- Prepare and submit the current DPIA and maintain it as processing changes.
- Approve privacy notices, retention schedules, international-transfer arrangements and data-subject request procedures.
- Establish breach response, regulator notification and affected-person notification procedures.
- Review cross-border processors, subprocessors, hosting regions and contractual safeguards.

Official references:
- OIC controller obligations: https://oic.gov.jm/content/what-are-obligations-data-controllers
- OIC breach obligations: https://oic.gov.jm/content/what-are-obligations-data-controllers
- Data Protection Act, 2020: https://www.oic.gov.jm/sites/default/files/page-files/The-Data-Protection-Act-2020-No.-7%20%28WebCompressed%29_0.pdf
- Data Protection Regulations, 2024: https://oic.gov.jm/sites/default/files/page-files/The%20Data%20Protection%20Regulations%2C%202024%20%28Minister%27s%29.pdf

## Android release build evidence

The latest PR Android workflow successfully built the Capacitor website bundle, debug APK, release APK variant and Play Store AAB. The generated artifacts were `Tikora-release-unsigned.aab` (about 35 MB) and `Tikora-release-unsigned.apk` (about 61 MB); no signing keystore or signing passwords were configured in that workflow run. The Android workflow also reported that production Supabase Actions variables were missing and fell back to `.env.example`, so this was a non-production-configured CI artifact. Firebase Android configuration was absent, leaving native FCM call alerts inactive in that build.

Before a production Play Store build, configure these values in GitHub **Settings → Secrets and variables → Actions** (never commit or paste secret values into chat):

**Repository Actions variables**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or the supported `VITE_SUPABASE_ANON_KEY` fallback)
- `VITE_TIKORA_VAPID_PUBLIC_KEY` where web push is enabled

**Repository Actions secrets**
- `TIKORA_ANDROID_KEYSTORE_BASE64`
- `TIKORA_ANDROID_KEYSTORE_PASSWORD`
- `TIKORA_ANDROID_KEY_ALIAS`
- `TIKORA_ANDROID_KEY_PASSWORD`
- `TIKORA_FIREBASE_GOOGLE_SERVICES_JSON_BASE64` for Firebase/FCM native notifications

The workflow must then produce a signed release AAB, pass the production Supabase bundle check, and have its signing certificate and Play App Signing configuration verified in Play Console. An unsigned AAB is not ready for upload as a production release.

## Current release decision

**Google Play submission is not certified ready by this register.** The existing report/block/account-moderation and deletion foundations are real, but complete content-level UGC reporting, pre-UGC policy acceptance, published child-safety standards/contact, operational CSAE/CSAM response, external deletion request verification, Data Safety accuracy, and Android billing-policy compliance remain to be evidenced.

**Legal approval is an external dependency.** The documents above describe the engineering and compliance work required; they are not final approved legal instruments.
