# TIKORA Settings and Device Hub

This document describes the Settings Device Hub integrated into the existing TIKORA Settings & Privacy route. The hub reuses the existing identity, account preferences, legacy-contact, wallet, marketplace, Screen Time, media, theme and calling workflows. It is a navigation and capability-discovery layer, not a second account or device-management backend.

## Available TIKORA workflows

- Personal information and date of birth: existing private TIKORA account settings.
- Sign-in and security: existing account switch, deactivation/reactivation and permanent-deletion workflow. It is not a passkey or MFA management console.
- Legacy contact: existing trusted TIKORA username nomination and separately reviewed account-continuity workflow. A nomination does not grant account access or transfer ownership.
- Payment and billing: existing TIKORA Wallet, checkout and merchant integrations.
- Shipping: existing Marketplace buyer centre, buyer addresses, order and shipping-provider workflows.
- Local site storage: browser-origin storage estimate, scoped TIKORA cache cleanup and local offline-download cleanup. This is not cloud storage.
- Files: existing local/offline media and media library screens.
- Family: the current app has a Family Pairing notification preference only; family groups, guardian/child roles and shared family plans are not enabled.
- Screen Time: existing TIKORA foreground-use tracking only; it does not inspect other apps or provide device-wide usage history.
- TIKORA calls: existing voice/video calling, not Apple FaceTime.

## Android system handoffs

The native Capacitor plugin delegates the following tasks to Android settings where an activity is present: Wi-Fi, Internet, Bluetooth, airplane mode, SIM/operator settings, mobile-data usage, roaming, manual network selection, APN settings, device information/phone number, Wi-Fi Calling/carrier settings, eSIM profile management, hotspot/tethering, Ethernet, VPN, Private DNS, location, display, sound/headphone settings, general Android Settings for battery details, Home launcher selection, Android security, Safety Center/emergency settings, captions, accessibility, date/time, locale, notifications, app details and app management.

These are system screens, not in-app toggles. Android and the manufacturer may hide or replace a page. Carrier privileges may be required for some mobile-network and SIM operations. eSIM activation requires a compatible eUICC device, carrier provisioning and operating-system support. TIKORA never reads or stores a SIM PIN, activates roaming, changes APNs, changes the device passcode or places an emergency call.

getBatteryStatus reads only values exposed by Android's BatteryManager and the sticky battery-change intent: remaining charge level, charging/status, current battery condition reported by Android, temperature, voltage, current and charge-counter values when exposed. The battery condition is not a battery-wear or battery-lifespan percentage. Battery usage history and per-app graphs are not exposed through a universal third-party intent; the hub opens Android Settings and users select Battery on their device. Manufacturer-specific screens vary.

## Accessibility

The Accessibility category persists account-scoped TIKORA presentation preferences through the existing account_preferences.advanced_settings field (migration 230):
- Font scaling: normal, large or extra large.
- High-contrast presentation.
- Larger in-app touch targets.
- Reduced motion (reuses the existing preference).

The Hearing and Speech categories identify device-level caption/voice-access settings and existing caller-name announcements. These options do not claim to enable system hearing aids, live transcription or OS speech recognition from a web view.

## Not yet activated services

- iCloud/CloudKit account linking, cloud backups and restore.
- TIKORA Family groups, guardian roles, supervised accounts and shared plans.
- TIKORA Find My Device, remote ring, lost mode or background location tracking.
- Cross-device TIKORA cloud file storage and backup.
- A TIKORA app lock / passkey / MFA management workflow beyond existing authentication and account-security features.
- iOS native settings handoff for carrier, biometric, battery, launcher and accessibility controls; these controls remain in the iOS Settings app until a dedicated iOS client bridge is implemented.

The hub visibly marks these as unavailable or limited. It must not show fake controls or ask for Apple ID credentials.

## Data and migration policy

The new accessibility choices are stored in the existing account_preferences.advanced_settings JSON field (migration 230). This work does not require a new database table or migration. Production migration history has known version/name drift; no migration-history edits, resets, schema changes or production SQL migrations are part of this frontend/device-settings change.

## Verification

Run:
- npm run check:connections
- npm test
- npm run typecheck
- npm run build
- Android Gradle compile/instrumentation checks on a connected CI runner/device matrix.

Physical Android device testing is required for carrier-specific intents, SIM/eSIM, Safety Center, manufacturer-specific battery properties and accessibility service behavior. Emulator success alone does not certify every phone/carrier combination.
