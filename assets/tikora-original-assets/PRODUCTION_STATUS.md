# Production Status

## Current deliverable boundary

This repository contains the original asset library foundation and an automated Blender pipeline for five independently authored TIKORA gift prototypes. The pipeline generates editable `.blend` sources, GLB runtime models, transparent PNG previews and SHA-256 manifests.

These procedural models are prototype geometry, not final photorealistic hero assets. They are deliberately labeled `prototype` and are not production-enabled. Final approval still requires professional sculpting/material refinement, animation clips, original sound masters, mobile/desktop performance tests, accessibility review, rights review and integration QA.

## Build and validate

From repository root:

```bash
blender --background --python assets/tikora-original-assets/tooling/blender/build_gift_assets.py
python3 assets/tikora-original-assets/tooling/validate_gift_build.py
```

GitHub Actions runs the same pipeline and publishes a 30-day artifact. The workflow does not deploy assets to TIKORA production or alter the wallet/gift ledger.

## Safe production rule

Only assets with status `approved`, `optimized` and `integrated`, complete provenance and a verified QA record may be served in production. Prototype outputs remain excluded from the production catalogue.
