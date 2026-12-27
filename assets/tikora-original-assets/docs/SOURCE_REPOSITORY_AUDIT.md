# Source Repository Audit

Audit date: 2026-12-27. Repository trees were read from the connected GitHub account. This is an inventory pass, not a claim that every binary asset has been visually inspected or licensed.

## Core sources reviewed

| Repository | Role | Reuse / handling |
|---|---|---|
| `Tikora` | Production app, existing asset library, gift catalogue, brand contracts, live gifting security, creator media | Source of truth for runtime integration; preserve existing behavior and ledger |
| `Tikora-References` | Central index, source inventories, category routing and deduplication manifests | Governance and provenance source |
| `Tikora-Live-Streaming-References` | LIVE/broadcast references | LIVE overlays, stream stage, media effects |
| `Tikora-Multi-Guest-References` | Multi-guest layouts and guest SVGs | Guest layouts and participant-state assets |
| `Tikora-CoHost-References` | Co-host references | Host compositions; keep distinct from Multi-Guest |
| `TIKORA_SOCIAL_PLATFORM_BRAND_KIT` | Exact TIKORA logos and platform directory | Logo is immutable; use exact source assets |
| `TIKORA-SOCIAL-MEDIA-PROFILE-REFERENCES` | 233-platform profile reference structure | Profile UX research, not a license to copy platform assets |
| `TIKORA-Characters-` | Shared character registry architecture | Character identity, poses, expressions, licensing and consent model |
| `Premium-3D-icon-library` | Existing TIKORA icon renderer and catalogue | Preserve canonical icons; extend consistently |
| `Tikora_Themes` | Theme system, PBR materials, GLTF model, scenes, motion and textures | Reuse the existing standards and link theme-owned assets |
| `Tikora_Wallpaper` | Wallpaper catalog and delivery | Remains canonical for wallpapers |
| `Tikora_System_Sound` | System sound catalogue | Remains canonical for system audio |
| `Tikora_Notification_Sound` | Notification sound catalogue | Remains canonical for notification audio |
| `Tikora_Ringtones` | Ten original WAV ringtones and generator/validator | Preserve and link existing original WAVs; do not duplicate |
| `Tikora_Cars` | Game vehicle data, including binary model/texture-related files | Treat as unverified third-party/game-derived source until rights and format are reviewed; do not import into commercial production |
| `Temporary-animations-gifts-references-live-gifts` | Five MP4 gift-animation examples | Reference-only; no production copying |

## Verified observations

- The main TIKORA tree contains existing `docs/GIFT_CATALOGUE.md`, `docs/LIVE_GIFTING_SECURITY.md`, `docs/ASSET_LIBRARY.md`, and `docs/TIKORA_BRAND_AND_IDENTITY_SOURCE_OF_TRUTH.md`.
- Existing gift catalogue documentation records a dated 1,687-entry third-party snapshot, artwork source URLs and important regional/licensing caveats. It explicitly does not bulk-copy artwork.
- Existing TIKORA gifting security uses the existing wallet, `send_gift` RPC, ledger, combos and creator records. Asset work must not create a parallel wallet or ledger.
- The existing premium icon library defines exact graphite/champagne-gold art direction and stable naming/QA conventions.
- Tikora Themes already has PBR material definitions, a GLTF emblem, textures, scenes, motion metadata and 15 theme icons.
- Tikora Ringtones contains ten original WAV files and a reproducible generator. System and notification sound repositories currently expose catalog/documentation structures; check actual media files before declaring their content complete.
- The temporary gift reference repository contains five MP4 files: Whale, Sports Car, Lion, Interstellar and Zeus. They are examples only.

## Exclusions / cautions

- Do not import game files, proprietary logos, UI captures, ripped models, or soundtracks into the production library without documented redistribution rights.
- Do not copy existing domain-owned wallpapers, ringtones, system sounds or theme media into this shared library; link to the owning repositories.
- Do not infer a file is a valid 3D model merely from its extension. Inspect format, structure, provenance and rights first.
- Repository inventories can be incomplete when source trees are private, unavailable or not mounted. Re-run the audit before release.
