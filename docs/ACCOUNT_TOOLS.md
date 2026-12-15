# Tikora account tools

The More screen groups the requested account and creator tools while reusing existing app workflows where they already exist.

## Assets

- **Balance** opens Tikora's existing wallet. The displayed amount is denominated in Tikora coins, not cash or a withdrawable balance. Authenticated balances continue to come from the existing wallet sync and ledger; a local preview amount is not represented as a settled wallet.

## Personal Tools

- **Activity Center** is a named entry point to the existing notifications and invitation center. Co-host invitations, Multi-Guest invitations and notification read-state are not duplicated.
- **Offline Videos** downloads eligible HTTPS video posts into IndexedDB on the current device. Saved copies can be played and removed from the Offline Videos page. The feature does not upload a second copy or promise cross-device synchronization. A source host may block downloads through authentication or CORS rules; storage can be removed by browser or app storage cleanup.
- **Your QR Code** generates a downloadable QR PNG for a Tikora profile URL and supports copying or sharing the link. Opening another creator's QR link sends visitors to Tikora creator discovery with that username prefilled; the current account's own matching link opens its profile. This is a lightweight discovery link, not a new public-profile backend.

## Creation & business tools

- **Business Center** stores a business identity draft (name, category, site, contact email and description) on the current device. It is not a published or server-searchable business profile.
- **Business Suite** consolidates figures already available in Tikora: synchronized wallet coins, gross LIVE gift coins, gift transactions and post count. It reuses existing wallet and creator gift-ledger state; it does not create a second accounting ledger. It includes links to the existing Tikora Studio, Balance and Activity Center.
- **Tikora Studio** opens the existing Creator Studio, preserving its current LIVE, media, Fan Club and creative workflows.
- **Promote** saves a local promotion plan for an existing post with an objective, planning budget and duration. It does not create an advertising account, select an audience, charge a payment method, publish an advert or launch a campaign.

## Settings and Privacy

Profile visibility, activity status, content personalization, direct-message preference and notification preference are currently saved as local device preferences. They are not yet enforced by Supabase policies or push-notification delivery. This UI explicitly identifies that boundary; the controls must not be treated as server-side privacy guarantees until backend enforcement is implemented.

## Verification

`npm run check:account-tools` validates the menu entries, screen routes, reuse of existing wallet/notifications/Studio systems, IndexedDB use, QR encoding, settings keys and promotion safeguards. The standard TypeScript check and production build remain required in CI.


## Video Gifts

- Video posts expose a **Video gift** action when they are backed by a persisted Tikora post ID. Preview/sample posts are not eligible.
- Video gifts use the existing 1,687-entry catalogue and debit the same wallet balance as LIVE gifts. Migration 025 records each send in video_gift_events and the existing wallet_transactions ledger, and advances the existing gifter XP. There is no second wallet or duplicate gift catalogue.
- The database checks that the post is a video, the sender is signed in and active, the sender is not gifting their own post, the recipient is active, and followers-only posts are gifted only by followers. The wallet debit and gift-event insert happen in one database transaction.

## Subscriptions and Perks

- **Subscriptions & Perks** reuses the existing Fan Club. It supports join/leave, creator-defined level perks, member-only posts, chat and supporter recognition (migration 018).
- Fan Club membership is not a paid recurring subscription. Recurring billing, plan prices, payment-provider subscription IDs, renewals, cancellations, refunds and chargebacks are not activated until Tikora defines and configures those systems.

## Monetization

- The Monetization screen combines the existing creator LIVE gift ledger with video gift-event totals. It reports gross gift coins and gift counts only.
- Gross coins are not cash, revenue share, stored value or withdrawable earnings. Creator conversion, payout rates, settlement, tax handling, refunds and payout rails are not configured. The UI does not offer cash-out or imply a payment is due.

## Verification

- Creators can submit one pending request with a public HTTPS website or social-profile URL and a short statement. Requests are stored in verification_requests.
- Approval is manual and must be performed by a trusted service-role process. Only verified_creator_accounts controls the public verification badge; client users cannot insert or approve verified-account rows.
- The form does not collect government ID numbers, passwords, payment details or identity documents.

## Account Legacy

- A creator can nominate an existing active Tikora username and add non-sensitive instructions. The record is private to the account owner.
- A nomination does not grant login, access, ownership transfer, inheritance rights or automatic memorialization. Any future use requires a separate identity and legal review by Tikora.

## Account access and lifecycle

- **Switch account** signs out of the current session and opens the sign-in flow for another account. It does not merge accounts.
- **Deactivate account** records a reversible lifecycle state and hides the account's public profile, posts, comments and public LIVE listings through restrictive database read policies. The user is signed out and can sign in again to reactivate.
- **Delete account permanently** requires the account to be deactivated first and the exact username to be typed. The delete-tikora-account Edge Function verifies the caller's JWT, checks the username and lifecycle state, removes account-owned media from the tikora-media bucket, then deletes the Auth user so foreign-key cascades remove linked database records. This is irreversible and requires the function to be deployed with the Supabase service-role secret.
- Migration 025 must be applied to the Tikora Supabase project before these account and video-gifting controls are available. Do not apply it to the separate Minglora project.
