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
