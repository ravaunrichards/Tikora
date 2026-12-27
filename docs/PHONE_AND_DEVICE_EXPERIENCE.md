# Tikora Phone, Connections & Device Experience

**Status:** Product architecture and implementation acceptance plan. This document does not claim the native or backend work below is already complete.

**Repository:** `ravaunrichards/Tikora`  
**Implementation rule:** Extend the existing React 19 + TypeScript + Capacitor 9 application. Keep the current profile, inbox, direct-message, direct-call, LiveKit, Supabase, audio library, wallpaper, account-security and navigation implementations. Do not replace working modules with parallel copies.

## 1. Product structure

Add a new top-level **Phone** area and expand **Settings & Privacy** into clearly separated sections. A user should not need to hunt through one enormous settings page.

### Phone

- **Dialer:** numeric keypad, paste/scan number, country code, recent numbers, SIM selection, audio/video call actions, call status and quick decline messages.
- **Contacts:** Tikora contacts, device contacts (explicit import/sync), all contacts, favourites, groups, search, QR/contact scan, trash, duplicate review and contact settings.
- **Recent calls:** incoming, outgoing, missed, declined and completed; filter by audio/video, contact, SIM/route and date; call back, message, view profile and block/report.
- **Voicemail:** only after the chosen voice provider/recording design is implemented; include retention, deletion and user-controlled availability.
- **Call settings:** ringtone, caller announcement, vibration, notification display, quick responses, privacy, blocked contacts and audio route preferences.

### Calls — one-to-one and group

Keep the current `tikora_calls` and LiveKit direct-call foundation. Upgrade it with:

- A proper incoming-call screen and actionable notification, answered/declined/cancelled/missed states, caller profile/avatar and caller ID presentation.
- In-call timer, microphone mute/unmute, audio output picker (earpiece/speaker/wired/Bluetooth where exposed by the OS), camera on/off, front/back camera switch, video layout, screen sharing, participant list, add people, leave/end controls and a minimized floating call window.
- The call must stay alive when the user changes Tikora screens. Minimize/expand must not disconnect the room; only End call should end it.
- Busy handling: prevent a second simultaneous call for a participant, clearly show “on another call”, and keep missed/rejected call history.
- Per-contact call permissions, block/report, caller announcement preferences and quick decline response choices.
- Group calls require a participant/role model and call-token authorization for each invited/accepted participant. Do not simulate “add people” by placing additional separate one-to-one calls.
- Native background/incoming-call behavior requires Android Telecom/notification integration and device testing. Browser-only in-app call UI is not equivalent to a system phone call.

### Call providers and routes — keep these distinct

| Route | Meaning | Important behavior |
|---|---|---|
| Tikora Voice/Video | LiveKit-powered app-to-app internet calling | Needs an internet connection; Wi-Fi may avoid mobile airtime, but internet service may still cost money. |
| Carrier SIM voice | Ordinary telephone call through SIM 1 or SIM 2 | Uses the carrier dialer/Telecom path and may incur plan or roaming charges. Keep separate from LiveKit calls. |
| Carrier Wi-Fi Calling | Carrier-provided phone service over Wi-Fi | Availability, activation and emergency-address rules depend on carrier, SIM, country and device. Link to Android/carrier settings; do not claim Tikora can switch it on for every carrier. |
| Bluetooth | Audio accessory route for a call, such as headset, vehicle or earbuds | Bluetooth is not a separate free calling network. It routes audio for an internet or carrier call. |
| Device dialer hand-off | Open the system dialer with a number prefilled | Use the system dialer unless Tikora deliberately qualifies for and is selected as the default Phone app. |

The first supported release should provide Tikora internet calling plus safe hand-off to the system dialer. Becoming the default Android dialer is a separate opt-in product decision and requires the full Android Telecom contract, not just an in-app keypad.

## 2. Contacts and privacy

Create one canonical Tikora contact identity with optional links to device contact records.

- Fields: display name, phone numbers (labelled), email addresses, photo/avatar, company, role, groups, address, birthday/import date, relationship, notes, website and custom fields.
- Each field supports **Private**, **Friends**, **Followers**, **Selected people** or **Public** visibility. Default every new field to **Private**. Public visibility must never be inherited from the Tikora profile setting.
- Device sync is off until the user explicitly chooses import or sync and grants OS permission. Explain exactly which data will be read or written.
- Duplicate prevention: canonicalize phone numbers to E.164 where a country code is known; normalize email case/whitespace; compare provider IDs only within their provider. Offer merge/keep-both review instead of silently merging ambiguous contacts.
- Sync records need a source/device identifier, last-synced time, tombstone/deletion policy and conflict review. Never upload the entire address book to discover other Tikora members without explicit consent.
- Trash has recoverable deletion and a user-visible retention setting. Block lists are separate from deleting a contact.

## 3. Calendar

Build a first-party Tikora Calendar with month/week/day/agenda views, search, time-zone aware events, categories/calendars, reminders, recurring events, invitees, availability controls, event links and shared calendars. Provide explicit export/import and separately opted-in Google/Android calendar sync. A calendar permission must not be required merely to use Tikora Calendar.

## 4. Settings & Privacy navigation

Use these categories and sub-sections; show capability-aware controls rather than dead switches.

1. **Connections:** Wi-Fi settings/panel, saved connection guidance, Wi-Fi Calling settings, Bluetooth, Airplane mode settings, SIM manager, mobile data/data usage, hotspot/tethering, Ethernet, VPN, Private DNS, nearby-device scanning, printing, Quick Share, Android Auto and connected devices.
2. **Modes & Routines:** Sleep, Theatre, Driving, Exercise, Relax, Work and custom modes. Provide schedules, conditions and Tikora actions. Require approval/permission for device-level actions; do not silently change radios or system settings.
3. **Notifications:** per-feature/per-app Tikora controls, priority/sorting, lock-screen preview privacy, pop-up/floating style, DND schedules/exceptions, history, snooze/repeat, badges, suggested replies/actions, flash alerts and sound.
4. **Sounds & Vibration:** user-uploaded ringtone/notification sounds through the system picker, Tikora sound library, system defaults, separate Tikora playback preferences, touch/dial-pad/keyboard/charging feedback where supported, vibration patterns/intensity preferences where supported. Do not claim an ordinary app can set Android's global Ringtone/Media/Notification/System stream volumes independently; link to the device sound panel for system-wide levels.
5. **Display & Personalization:** light/dark/system/scheduled themes, brightness/appearance hand-off, color palettes, wallpapers, lock-screen/Tikora app appearance, icon packs, typography, home-screen layouts, accidental-touch guidance, animation/3D depth and reduced-motion alternatives.
6. **Battery & Performance:** battery level/percentage where reported, Tikora usage, media/network usage, background activity guidance, storage/cache and data saver preferences. Only report telemetry available to the app; do not fabricate device-wide real-time battery drain.
7. **Security:** Tikora app lock using Android BiometricPrompt/device credential where available, recovery method, session/device management, passkeys/2FA, permissions dashboard, security alerts and privacy checks. Android's actual PIN/pattern/password/face/fingerprint enrollment and system lock screen remain owned by Android Settings.
8. **Privacy & Permissions:** contacts, camera, microphone, location, nearby devices/Bluetooth, notifications, photos/media, calendar and files; purpose explanations, revocation shortcuts, profile/contact field visibility, blocking, account discovery and data export/deletion.
9. **Safety & Emergency:** user-entered emergency contacts and medical information, on-device privacy, optional emergency sharing, location-sharing duration and clear emergency-call hand-off. Do not present Tikora as an emergency service.
10. **Account & Backup:** backup, restore, transfer, connected devices, export, sessions, account recovery, reset options and permanent deletion. Backups must be encrypted, scoped to the account, restorable with the user's recovery factor and tested before enabling.
11. **Advanced:** side-button/app shortcuts only when supported, split screen/multi-window guidance, motion gestures, one-hand layout, screenshot/share controls, keyboard/mouse/controller behavior, dual-app limitations and navigation-bar guidance.
12. **General Management:** language, locale, date/time preference, keyboard/input choices, font size/style, navigation, accessibility (TalkBack, vision, hearing, interaction/dexterity), user guide, remote support, diagnostics, About Tikora, release/build status and update channel.

## 5. Native Android capability boundary

The Android companion layer must be implemented in `android-native/` and copied/registered by `scripts/prepare-android.mjs`. Use minimum necessary permissions, runtime grants, clear rationale and revocation handling.

- Wi-Fi enable/disable, direct network configuration, Airplane mode, SIM activation/provisioning, carrier Wi-Fi Calling and system lock-screen enrollment are not general-purpose app toggles. Open the relevant OS settings surface or obtain an allowed platform/carrier integration.
- Hotspot/tethering options and simultaneous Wi-Fi/mobile-data behavior vary by Android version, OEM hardware and carrier. Use system tethering settings for ordinary users. Do not promise universal repeater/bridge mode, MAC editing, router DHCP administration or Wi-Fi repeater behavior from a normal app.
- A user-selected default Phone app can integrate through Android Telecom (`InCallService`, dial intent, call UI and call history). Until that complete role is implemented and user-approved, Tikora should hand SIM calls to the system dialer.
- Screen sharing must use OS consent (MediaProjection on Android). Camera/microphone/output routing must respect OS permission and available devices. Device testing is required for earpiece, speaker, wired and Bluetooth routes.
- Contact access uses `READ_CONTACTS` / `WRITE_CONTACTS` only after a clear user action and runtime grant. Prefer OS contact picker when one-off selection is enough.
- Notifications, full-screen incoming-call UI, background execution, foreground services and app updates must follow the rules for the Android version and selected distribution store.

## 6. Updates and app distribution

Use a single application ID and the same release signing key for every in-place Android update. Maintain monotonically increasing Android version codes and a release manifest (version, release notes, minimum supported version, channel, checksum and migration compatibility).

- Google Play distribution: use Play's own update delivery and, when appropriate, the Play in-app update flow.
- Other stores: let that store's own updater deliver updates where available; otherwise show a signed release notice and send the user to the correct store listing. Do not download and silently install arbitrary APK files.
- Web deployment updates independently. Feature flags and backend compatibility must not strand older installed clients.
- Keep rollback and staged rollout options. Never ship signing keys or provider secrets in the client.

## 7. Accessibility, design and reliability requirements

- Premium visual language should use Tikora's existing design system and 3D icon library, with restrained depth, clear hierarchy and consistent feature navigation.
- Responsive layouts must work on compact and large phones, tablets, landscape, split-screen and web desktop. No clipped dialogs or controls hidden behind system insets.
- Every setting needs an accurate state source, loading/error/unsupported state, permission rationale, reset path and test. Never display a decorative toggle that does not execute a supported action.
- Reduced motion, contrast, scalable text, TalkBack labels, keyboard focus, switch access and accessible touch targets are release requirements.
- Do not log contact contents, call audio, private notes, medical data, location histories or authentication tokens.

## 8. Delivery phases and release gates

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| 1 | Phone UI and direct-call control upgrade | Existing one-to-one calling still works; incoming/active call remains connected while minimized; mute/camera/screen-share controls report real state; no UI overflow. |
| 2 | Call history, blocked callers, quick declines and notification delivery | Participant-only RLS; reliable missed/busy status; block enforcement; device notification tests on Android. |
| 3 | Native call audio routing and background incoming calls | Tested speaker/earpiece/headset/Bluetooth routes; Telecom/notification lifecycle; physical-device tests. |
| 4 | Group calling and participant management | Role-aware invitation and token authorization; call roster/seat integrity; multi-account integration tests. |
| 5 | Contacts, privacy fields and device import | Consent-based permission path; deduplication and merge tests; default-private fields; export/delete tests. |
| 6 | Calendar and reminders | Time-zone/recurrence tests, permission-safe operation, reliable reminder behavior and optional external sync. |
| 7 | Connections and SIM hand-off | Accurate support matrix; Android settings hand-off; real dual-SIM testing; no fake system toggles. |
| 8 | Sounds, notifications, modes and routines | Persisted preferences, channel-specific controls, audio upload validation and OS capability tests. |
| 9 | Security, app lock, permissions and account backup | Biometric/device credential integration; encrypted backup/restore drills; account recovery tests. |
| 10 | Display, themes, home screen, battery and advanced settings | Responsive design/accessibility matrix; device-reported values only; stable existing theme/profile settings. |
| 11 | User guide, remote support, safety and About | Privacy-safe diagnostics, consent-led support, accurate service/version status. |
| 12 | Distribution updates and release hardening | Play/other-store update paths, same-signing-key upgrade tests, staged rollout and rollback plan. |

## 9. Existing work inspected

- `src/CallCenter.tsx` already implements one-to-one LiveKit voice/video calls, incoming answer/decline, microphone mute, camera on/off, call lifecycle refresh and selected ringtone playback.
- `supabase/migrations/030_Direct_Calls.sql` creates participant-scoped direct calls and Realtime updates.
- `src/InboxTools.tsx` already stores per-conversation mute-call preferences.
- `src/App.tsx` mounts the CallCenter globally, so the call session can be retained while the user navigates the app.
- `src/AudioLibrary.tsx`, `src/WallpaperHomeScreen.tsx`, `AccountCenter.tsx`, and the existing account/security controls should be extended, not duplicated.
- `android-native/GameWaveCapturePlugin.kt` and `scripts/prepare-android.mjs` establish an existing pattern for a native Capacitor bridge. Do not reuse GameWave's capture room or permissions as the direct-call implementation.

## 10. Implementation progress — 26 December 2026

The active implementation branch is `feat/tikora-phone-device-experience-foundation`, proposed in PR #607.

- **Phase 1 — call control increment implemented in the branch:** minimize/restore, device-aware audio output selection, native Android speaker/earpiece/wired/Bluetooth route bridge, camera switching (including mobile facing-mode fallback), screen-share controls and separate remote screen-share rendering. Android build and physical-device acceptance are still required.
- **Phase 2 — call history and call events implemented in the branch:** recent call history, call-back action, recipient quick-decline messages, reuse of the existing account-block operation, server-side 45-second missed-call expiry and private Activity Center notifications for incoming, answered, declined and missed calls. Migration `205_Direct_Call_History_And_Decline_Responses.sql` is registered.
- **Caller identity and announcement:** the in-call panel now displays a caller profile image when available. An opt-in, off-by-default caller-name announcement uses the device speech service while TIKORA is open. This does not provide full-screen or audible background caller notifications when the app is closed.
- **Phone screen:** a Phone destination is available from More and Personal Tools. It provides a dial pad and `tel:` hand-off to the device's system dialer for carrier/SIM calls. SIM selection and carrier Wi-Fi Calling remain controlled by Android and the carrier. Tikora Voice/Video remains the separate LiveKit internet calling route.
- **Contacts:** a private, account-owned address book is available from More and Personal Tools, with add/edit, groups, favorites, Trash/restore, CSV import, normalized phone/email duplicate checks, preferred-SIM preference and per-field sharing preferences defaulted to Private. Migration `206_Tikora_Contacts_Address_Book.sql` is registered. The Contacts feature does not upload a device address book in the background.
- **Migration safety:** migrations 205 and 206 and their manifest hashes are committed to the feature branch only. They have not been applied to hosted Supabase. Do not deploy either migration until the repository/hosted migration-history reconciliation gate passes.

## 10. Group calling implementation progress — 26 December 2026

- **Group call schema:** migration `207_Tikora_Group_Calls.sql` adds host-owned group rooms and participant invitations, with RLS and RPC-only writes.
- **Invitation lifecycle:** the host can invite one to seven people, members answer or decline, the host can add participants while active, participants can leave, and only the host can end the room for everyone.
- **Busy and block protection:** group starts and invitations reject accounts involved in another ringing/active call and enforce existing block checks under ordered transaction locks. One-to-one call creation also checks pending/active group-call memberships.
- **Media authorization:** the LiveKit token function checks participant membership and acceptance before issuing a group-room token. Pending invitees cannot join or publish.
- **Group interface:** a global GroupCallCenter supports create, incoming invitations, resume, participants, mute, camera, camera switching, screen sharing, audio route selection, minimize/restore, add people, leave and host end.
- **Realtime cleanup:** group call end events disconnect participants' local rooms. Invitations sent into an active room are surfaced as answerable incoming group calls.
- **Validation:** `scripts/check-group-calls.mjs` is wired into CI and checks authorization, RLS, capacity, state transitions, media token rules, screen sharing and call controls.
- **Not yet a production claim:** the new group-call migration and edge-function change remain on the feature branch until full CI, Android build and the disposable database migration test pass. Hosted Supabase/production Edge Functions have not been updated.

## 11. Calendar implementation progress — 26 December 2026

- **Calendar data model:** migration `208_Tikora_Calendar_And_Shared_Calendars.sql` adds owner-private calendars, calendar membership, events, timezone names, all-day events, recurrence settings and reminder preferences.
- **Privacy and sharing:** new calendars and events default to private. Owners can invite viewers or editors; invitees must accept before seeing shared events. Private events remain hidden from other members. Owners can remove members through a protected RPC.
- **Event controls:** create/edit/delete, title, description, location, categories, all-day flag, calendar timezone, repeat frequency/interval/end date and reminder preference.
- **Views and navigation:** Month, Week, Day and Agenda views; event search; calendar filtering; optional shared-calendar invitations; ICS export. The screen is available from More and Personal Tools.
- **Time zones and recurrence:** event wall-time inputs are converted using the selected calendar timezone. Recurring events are expanded into the visible date range for display.
- **Reminder boundary:** reminder lead times are persisted with events. Background push delivery, native scheduled notifications and Google/Android calendar synchronization are not claimed complete.
- **Validation:** `scripts/check-calendar-center.mjs` is wired into CI for calendar privacy, sharing, timezone, recurrence, export, and migration-manifest checks. The latest full CI run is pending.

## 12. Current non-claims

This architecture document does **not** mean that SIM dialing inside Tikora, carrier Wi-Fi Calling, default-dialer takeover, full system sound sliders, hotspot repeater mode, call recording, voicemail, device-wide lock-screen customization, contacts sync, calendar sync, backup/restore or cross-store silent self-updates are implemented. Each item requires the relevant provider, Android role/permission, policy review and release tests described above.
