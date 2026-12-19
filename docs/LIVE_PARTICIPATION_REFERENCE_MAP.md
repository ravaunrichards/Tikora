# Tikora LIVE participation reference map

## Co-host

The Co-host feature is a host-composition system, separate from Multi-Guest. Supported compositions: Duo (Host A vs Host B), Trio (Host A, B and C), Squad (Host A, B, C and D), and Team 2v2 (Hosts A and B versus C and D).

Reference captures live under `Temporary-Reference/Crop References/co host reference/`:
- `Screenshot_20261116_191741_TikTok.jpg`
- `Screenshot_20261116_192002_TikTok.jpg`
- `Screenshot_20261116_192116_TikTok.jpg`
- `Screenshot_20261116_193513_TikTok.jpg`
- `Screenshot_20261116_215030_TikTok.jpg`
- `Screenshot_20261116_222412_TikTok.jpg`
- `Screenshot_20261118_145028_TikTok.jpg`
- `Screenshot_20261118_171738_TikTok.jpg`
- `Screenshot_20261118_172639_TikTok.jpg`
- `Screenshot_20261118_173407_TikTok.jpg`
- `Screenshot_20261118_173747_TikTok.jpg`

## Multi-Guest

The nine Multi-Guest layouts use the bundled production PNG assets under `public/assets/library/layouts/` and their matching original JPG references in `Tikora-Multi-Guest-References/references/Guests Layout/`: Side by Side, Fixed Grid, Fluid Grid, Fixed Panel, Fluid Panel, Full Screen, Roundtable 1, Roundtable 2, and Spotlight. Runtime thumbnails load from Tikora's own asset bundle; the permanent reference archive is retained for source traceability. These control only the separate Multi-Guest stage.

Multi-Guest has its own invitation, roster, capacity, layout setting and publishing authorization. Guests do not count toward Co-host capacity or Team 2v2 assignments. A user cannot hold both roles in the same LIVE.

Each of the nine Multi-Guest layouts stores its own seat capacity, seat-lock state, participant-name visibility and circular Audio-only seat preference in `live_rooms.multi_guest_layout_settings`. Host-only database functions persist layout selection and each layout's settings; database triggers enforce the selected layout's effective seat capacity and lock state for invitations and accepted guest seats. Audio-only guest participants render as individual circular seats. Co-host compositions and controls remain unchanged.

## Security and deployment

- Co-host membership is created only after invitation acceptance and is checked server-side against host capacity.
- Multi-Guest capacity and invitation status are checked server-side.
- Remote participant video is mounted in its own tile; remote audio is mounted separately.
- `manage-live-participant` authenticates the caller and uses a server-only service-role client. Hosts can remove participants, a participant can leave their own seat, and only the room owner can end the room.
- Apply migration `019_live_participation_hardening.sql` after migrations 001–018, then deploy `manage-live-participant` with service-role and LiveKit credentials.

## Permanent reference locations — 16 December 2026

The permanent source archive for the two additional image intakes is linked through the updated `Tikora References` submodule. The UI/UX category pins both complete source repositories at their inspected commits:

- [Temporary-References-1 pinned source tree](https://github.com/ravaunrichards/Tikora-UI-UX-References/tree/main/sources/intake/Temporary-References-1)
- [Temporary-References-2 pinned source tree](https://github.com/ravaunrichards/Tikora-UI-UX-References/tree/main/sources/intake/Temporary-References-2)
- [Co-Host reference collection](https://github.com/ravaunrichards/Tikora-CoHost-References)

For the 11 Co-Host captures identified above, three source images are exact SHA matches in the Co-Host collection and eight are exact SHA matches in the UI/UX reference collection. See the Co-Host `manifests/SOURCE-MANIFEST.csv` for their source commits, hashes and exact destinations. These are reference assets only; they do not change LIVE runtime behavior or merge Co-Host with Multi-Guest.
