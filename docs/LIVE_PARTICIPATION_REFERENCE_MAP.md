# Tikora LIVE participation: reference-to-feature map

## Product separation

Tikora has two separate ways for people to appear on a LIVE:

- **Co-host** is a host role. The room owner invites another creator to co-host; accepted creators appear in the host composition and are represented in `live_participants` with the `co_host` role. Host composition is selected separately as Duo, Trio, Squad or Team 2v2.
- **Multi-Guest** is a guest participation role. The room owner enables guest participation, sets guest capacity, invites viewers/creators and manages a separate guest roster. Accepted guests are stored only in `live_guest_participants`.

These roles do not share invitation tables, participant records, capacity limits, stage layout state or role labels. A creator cannot hold both roles in the same LIVE. Guest joins and leaves must not change the host composition; Co-host composition changes must not consume guest capacity.

## Multi-Guest layout references — all 18 assets

The nine supplied layout designs are assigned to the **Multi-Guest stage**, not the Co-host host-composition selector. Each layout uses its PNG crop as the in-product preview and its JPG source as the original reference:

| Layout | PNG crop preview | JPG source reference |
| --- | --- | --- |
| Side by Side | `Crop References/Guests Layout/png/Side by Side.png` | `Guests Layout/Side by Side.jpg` |
| Fixed Grid | `Crop References/Guests Layout/png/Fixed Grid.png` | `Guests Layout/Fixed Grid.jpg` |
| Fluid Grid | `Crop References/Guests Layout/png/Fluid Grid.png` | `Guests Layout/Fluid Grid.jpg` |
| Fixed Panel | `Crop References/Guests Layout/png/Fixed Panel.png` | `Guests Layout/Fixed Panel.jpg` |
| Fluid Panel | `Crop References/Guests Layout/png/Fluid Panel.png` | `Guests Layout/Fluid Panel.jpg` |
| Full Screen | `Crop References/Guests Layout/png/Full Screen.png` | `Guests Layout/Full Screen.jpg` |
| Roundtable 1 | `Crop References/Guests Layout/png/Roundtable 1.png` | `Guests Layout/Roundtable 1.jpg` |
| Roundtable 2 | `Crop References/Guests Layout/png/Roundtable 2.png` | `Guests Layout/Roundtable 2.jpg` |
| Spotlight | `Crop References/Guests Layout/png/Spotlight.png` | `Guests Layout/Spotlight.jpg` |

The nine PNGs are selectable from **Guest layout**. Each option also links to its matching JPG source. The selected Multi-Guest layout is persisted through the existing `live_rooms.layout` field. Host composition is persisted separately through `live_rooms.cohost_format`.

## Co-host workflow references — all 11 assets

The following original captures are part of the Co-host and battle collection. They remain accessible in Creator Studio → Reference Vault and are the visual source set for Co-host discovery, invitations, host composition and battle-oriented host workflows:

| Source capture | Reference file |
| --- | --- |
| 16 November 2026 · capture 1 | `Crop References/co host reference/Screenshot_20261116_191741_TikTok.jpg` |
| 16 November 2026 · capture 2 | `Crop References/co host reference/Screenshot_20261116_192002_TikTok.jpg` |
| 16 November 2026 · capture 3 | `Crop References/co host reference/Screenshot_20261116_192116_TikTok.jpg` |
| 16 November 2026 · capture 4 | `Crop References/co host reference/Screenshot_20261116_193513_TikTok.jpg` |
| 16 November 2026 · capture 5 | `Crop References/co host reference/Screenshot_20261116_215030_TikTok.jpg` |
| 16 November 2026 · capture 6 | `Crop References/co host reference/Screenshot_20261116_222412_TikTok.jpg` |
| 18 November 2026 · capture 1 | `Crop References/co host reference/Screenshot_20261118_145028_TikTok.jpg` |
| 18 November 2026 · capture 2 | `Crop References/co host reference/Screenshot_20261118_171738_TikTok.jpg` |
| 18 November 2026 · capture 3 | `Crop References/co host reference/Screenshot_20261118_172639_TikTok.jpg` |
| 18 November 2026 · capture 4 | `Crop References/co host reference/Screenshot_20261118_173407_TikTok.jpg` |
| 18 November 2026 · capture 5 | `Crop References/co host reference/Screenshot_20261118_173747_TikTok.jpg` |

Co-host's four supported compositions remain explicit: Host A vs Host B; Host A/B/C; Host A/B/C/D; and Hosts A & B vs C & D. Multi-Guest participants never fill these host positions or alter their team counts.

## Behaviour and service boundaries

- Co-host invitation lifecycle: `live_invitations` and the Co-host invitation RPCs.
- Co-host membership: `live_participants`; a Co-host can leave independently, and only the room owner can remove a Co-host.
- Multi-Guest invitation lifecycle: `live_guest_invitations` with 10-minute expiry.
- Multi-Guest membership: `live_guest_participants`; a guest can leave independently, and only the room owner can remove a guest.
- LiveKit publishing remains limited to the room owner and accepted Co-host/Multi-Guest participants. Viewers receive subscribe-only tokens.
- Host removal now removes the correct role record and calls LiveKit's room service to disconnect the participant. LiveKit Cloud can revoke the existing token; self-hosted deployments do not support server-side token revocation, so Tikora uses a 10-minute token TTL as an additional limit.
- Host ending a LIVE remains a distinct room-ending action; deploying the updated Edge Function and applying migrations through 012 is required for the new removal and Co-host departure paths.

## Complete source library

Tikora's `public/reference-manifest.json` continues to index the full supplied library: 519 files from `ravaunrichards/Reference` and 1,150 files from `ravaunrichards/Temporary-Reference`. This focused implementation uses the 18 Host and participant layout assets and all 11 Co-host and battle captures without copying the full binary collection into Tikora's Git history.
