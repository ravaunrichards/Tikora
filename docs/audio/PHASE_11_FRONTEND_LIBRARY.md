# TIKORA Phase 11 — Frontend Audio Library

## Status and dependency

The audio library is mounted in **Settings and Privacy** and uses the Phase 10 authenticated Edge Function contract. This branch is stacked on Phase 10 PR #310, which depends on Phase 9 PR #309 and Phase 3 PR #303.

The component deliberately renders only catalogue results returned by the backend `search` action. It does not generate demo sounds, bundle placeholder audio, or query raw storage paths. If no real recording has passed licence and technical verification, the interface displays an explicit empty state.

## User experience

- Category tabs are populated by the backend `categories` action.
- Search and category changes call the backend `search` action; only active, available, verified assets are returned.
- Selecting a row loads the backend `metadata` response, including version details and the version-specific verified licence.
- The licence URL, attribution requirement and attribution text are shown with the selected recording.
- Preview obtains a short-lived URL from the existing `audio-asset-access` function; the frontend never constructs a Storage object path or public URL.
- Playback includes play/pause, elapsed/total time, seek and volume controls.
- Signed-in users save category selections through `preferences_set`; the current selection is loaded through `preferences_get`.
- Loading, unavailable, empty-catalogue, service-error and playback-error states are visible.
- Controls use native buttons, labelled inputs, tab semantics and responsive layouts.

## Backend contract

All catalogue and preference requests use `POST /functions/v1/audio-catalog-api` through the Supabase client, preserving the signed-in session:

| Action | Frontend use |
|---|---|
| `categories` | Category navigation |
| `search` | Search/filter the approved catalogue |
| `metadata` | Selected asset details and licence |
| `preferences_get` | Restore saved sound selections |
| `preferences_set` | Save the current category selection |

Preview uses `POST /functions/v1/audio-asset-access` with `{ assetId, action: "preview", expiresIn: 300 }`. The returned signed URL is treated as a short-lived capability and is not persisted.

## Playback and device constraints

Playback starts only after the user activates a preview control. Browser and mobile WebView autoplay policies can still reject playback; the UI reports that error and lets the user retry. Audio is paused when the component unmounts. The volume and seek controls use the native media element.

## Verification

Source-level integration is implemented, but runtime verification must follow deployment of PRs #303, #309 and #310 in dependency order. No authentic approved recording was available in the inspected production catalogue at Phase 10, and no real audio file has been uploaded or approved. Therefore the following are **not claimed as passed**:

- Browsing actual production categories and real approved files.
- Searching a populated production catalogue.
- Actual stored-file preview and playback on desktop, Android and iOS.
- Persisting and reloading a user preference against production records.
- Licence/attribution display for an actual approved recording.

After the prerequisite migrations and functions are deployed, test with a real acquired recording whose source licence allows commercial use and redistribution, and whose stored bytes have passed independent checksum and FFmpeg/FFprobe verification. Verify preview on desktop Chrome/Safari and Android/iOS WebViews, test seek/volume, verify the saved preference after re-login, and confirm pending/rejected assets never appear.

## Compatibility

The component is additive in Settings and Privacy. Existing gift cues, creator media, post soundtracks, call flows and notification delivery are not replaced or modified.
