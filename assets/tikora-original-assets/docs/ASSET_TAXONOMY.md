# TIKORA Asset Taxonomy

## Naming convention

- Stable ID: lowercase kebab-case, domain-prefixed where needed (e.g. `gift-abyssal-sovereign`, `badge-creator-legend`).
- Display name: original TIKORA product name; never reuse a TikTok gift name as the TIKORA asset's product identity.
- Source filename: `{asset-id}.{revision}.{format}`.
- Delivery filename: `{asset-id}.{platform}.{quality}.{format}`.
- No spaces, ambiguous abbreviations, random suffixes or names based only on source video filenames.

## Folder layout

```
assets/tikora-original-assets/
  README.md
  catalog/
    ASSET_CATALOG.json
    REFERENCE_TWIN_MAP.json
    schemas/
  docs/
  brand/
    approved-source-links/
  collections/
    live-gifts/
      entry/
      standard/
      premium/
      legendary/
      cinematic/
      combos/
      battle/
      seasonal/
    live-effects/
      transitions/
      particles/
      celebration/
      victory/
      event/
    profile-creator/
      avatars/
      frames/
      covers/
      creator-emblems/
    badges-achievements/
      verification/
      levels/
      rankings/
      achievements/
      fan-club/
    social-reactions/
      likes/
      reactions/
      stickers/
      comment-effects/
    live-ui-overlays/
      gift-notifications/
      top-gifter/
      goals/
      rankings/
      participant-layouts/
    gamewave/
    meetwave/
    academy/
    commerce-wallet/
    system-ui-icons/
    characters/
    vehicles-worlds/
  source/
    blender/
    substance/
    vector/
    audio/
    animation/
  exports/
    web/
    android/
    ios/
    thumbnails/
    previews/
  references/
    external-links/
    supplied-repositories/
    internal-notes/
  tooling/
    generation/
    validation/
    optimization/
```

## Media deliverables by asset type

### 3D hero/gift asset
- Editable source: BLEND or another documented editable source.
- Runtime model: GLB/GLTF with named meshes, PBR materials, correct origin, scale and animation clips.
- Preview: transparent PNG/WebP plus neutral-background beauty render.
- Motion: GLB animation clips or documented transparent WebM/MP4 delivery where supported.
- Texture maps: base color, roughness, metallic, normal, AO and emissive only when required.
- Audio: separately authored WAV master and compressed runtime file, when sound is part of the experience.
- Manifest: exact duration, bounds, frame rate, texture size, polygon/vertex count, file size, codec and fallback.

### 2D/vector/UI asset
- Editable SVG or source document.
- Optimized SVG/PNG/WebP exports at required densities.
- Accessibility title/description and decorative/semantic designation.
- Dark/light/high-contrast review where applicable.

### Audio asset
- Original uncompressed WAV master; compressed OGG/MP3/AAC delivery as platform requires.
- Loudness, peak, sample rate, bit depth, duration, loop points and license metadata.
- No copyrighted TikTok sounds or third-party music unless explicitly licensed.

## Performance and accessibility
- Set budgets per delivery surface before approval.
- Use LODs, texture compression, animation simplification and static fallback for low-end devices.
- Do not block video playback or LIVE interaction while assets load.
- Respect reduced-motion and mute preferences.
- Keep foreground focus, text readability and contrast intact.
- Validate on low-, mid- and high-range Android devices and desktop browsers.