# TIKORA Cloud, Family and Device Services

## Scope

This release adds three account-linked services to the Settings & Device Hub. They use the existing TIKORA Supabase Auth identity and do not introduce another account or password.

## TIKORA Cloud Files

- Private Storage bucket: `tikora-cloud`.
- Object paths are scoped to the authenticated user's UUID.
- The browser encrypts file bytes before upload using AES-256-GCM.
- Encryption keys are derived with PBKDF2-HMAC-SHA-256, 310,000 iterations and a random 128-bit salt. Each file has a random 96-bit AES-GCM IV.
- The stored object includes a small version header, salt, IV and ciphertext. The metadata row stores the original filename, MIME type, encrypted size and SHA-256 checksum.
- The recovery passphrase is not sent to Supabase and is not stored by TIKORA. It is required for each upload and download; losing it means the file cannot be decrypted.
- Files up to 100 MiB are supported. The user can upload, decrypt/download and delete their own files.
- Storage objects and metadata are private and owner-scoped by RLS.

This is encrypted file storage, not an automatic full-device backup, iCloud/CloudKit synchronization, or backup of every TIKORA database record. iCloud is an Apple service and requires an Apple-native target, Apple Developer signing and CloudKit entitlements.

## TIKORA Family

- One active family group per account owner.
- Existing TIKORA users can be invited by username.
- Invitations are pending for seven days, create an in-app notification for the invited account and do not add a member until the invited account explicitly accepts. Owners receive an in-app notification when an invitation is accepted or declined.
- Roles: owner, guardian, child/supervised, member.
- The owner can set a child member's supervision preference and daily app-use limit (1–1,440 minutes).
- RLS limits group membership, invitations and supervision controls to participants and the group owner.
- Guardian membership does not expose another user's private messages, payment details or private media.

The current implementation stores app-level supervision preferences. It does not yet enforce daily limits across every TIKORA module, control Android/iOS system Screen Time, or replace Apple Family Sharing / Google Family Link. Do not present those system-wide controls as active.

## TIKORA Device Registry

- Each browser/app installation can register a device using a random local identifier whose SHA-256 hash is stored server-side.
- A user can rename, list and remove their own registered devices.
- Location sharing is off by default.
- A one-time location can only be captured from the device currently in use after an explicit user action and OS permission.
- Stopping sharing or removing a device clears its stored coordinates and accuracy.
- No background or continuous location tracking is performed.

Removing a device from the TIKORA registry does not remotely revoke its operating-system login, Supabase Auth refresh token, or device passcode. Remote session revocation requires a separately verified session-management flow.

## Existing settings preserved

- Personal information and sign-in/security remain in the existing account and authentication screens.
- Legacy Contact nominations now create an in-app notification and require explicit acceptance by the nominated TIKORA account. Owners receive an in-app notification when the contact accepts or declines. Acceptance does not grant account access, transfer ownership, authorize withdrawals or trigger automatic memorialization; any future action remains subject to a separate identity and legal review.
- Payments and billing open the existing TIKORA Wallet and payment-provider workflows.
- Shipping addresses and orders open the existing Marketplace buyer centre.
- Mobile/SIM, battery, display, accessibility and emergency controls use Android system settings where supported. Carrier and OS restrictions still apply.
- Native Android TIKORA app lock uses AndroidX BiometricPrompt with strong biometrics and, on Android 11/API 30+, secure device-credential fallback. It relocks when the app leaves the foreground.
- iOS-native Face ID, iCloud/CloudKit and Apple system controls require an iOS target and Apple-authorized signing/entitlements.

## Database objects and policies

Migration 255 adds:

- `tikora_family_groups`
- `tikora_family_members`
- `tikora_family_invitations`
- `tikora_registered_devices`
- `tikora_cloud_files`
- private helper functions for family membership/ownership checks
- private Storage bucket `tikora-cloud` and owner-folder policies

The migration is additive. It does not rewrite existing profile, payment, marketplace, media, authentication or legacy-contact records.

## Verification

The PR adds regression tests for client-side encryption, family invitation acceptance, RLS and Storage scoping, current-device location consent, route registration and canonical migration-manifest provenance. CI must also pass the TypeScript build, local migration application and Android/website delivery before merge. Production migration deployment is owned by the existing TIKORA Backend Render release hook.
