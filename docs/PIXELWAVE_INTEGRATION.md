# PixelWave integration

## Repository and module relationship

- Standalone source: [ravaunrichards/PixelWave](https://github.com/ravaunrichards/PixelWave).
- TIKORA integration: `modules/PixelWave` Git submodule.
- Reference archive: [ravaunrichards/PixelWave_Materials](https://github.com/ravaunrichards/PixelWave_Materials). It remains a separate, unchanged archive and is not copied into the runtime bundle.

## TIKORA launch contract

- Navigation item: Creator & Business → PixelWave.
- Screen identifier: `pixelwave`.
- The screen is registered as immersive and session-required.
- TIKORA owns authentication. A signed-out user is sent through the existing central TIKORA sign-in flow before the feature mounts.
- The embedded editor receives the authenticated profile display name and a Back to TIKORA callback.
- PixelWave does not create a second login flow or embed Supabase secrets in the browser.
- The TIKORA prebuild step initializes `modules/PixelWave` alongside the other first-party submodules.

## Current feature boundary

The integrated editor supports custom-size blank canvas creation, local raster image import, five original brush presets (Hard Round, Soft Airbrush, Ink Pen, Pencil and Dry Media), eraser, canvas eyedropper, precise hexadecimal colour entry, line/rectangle/ellipse/text tools, editable and reorderable layers, visibility/opacity, 16 canvas blend modes, per-layer undo/redo, six original creative looks, brightness/contrast/saturation/hue/warmth/monochrome adjustments, layered `.pxw` project save/open, and PNG/JPEG/WebP export. The editor is client-side and stores `.pxw` projects as local files. It does not yet persist projects to TIKORA Storage or sync them across devices. The authenticated TIKORA display name, username and avatar are passed from the host profile contract and shown in the embedded editor header. The standalone editor remains usable without TIKORA credentials.

Advanced selection and masks, retouching/healing, vector paths, RAW and colour-managed workflows, PSD/PSB compatibility, motion/video, AI-assisted generation, collaboration, and server-backed project storage are not implemented yet. They must remain explicitly unavailable until their full workflows, permissions, tests and operational dependencies are delivered.

## Standalone hosting status

A standalone Render static site was requested against the PixelWave repository with `npm install && npm run build` and publish directory `dist`. Render rejected creation with the Hobby Tier 25-service limit. No existing service was changed or removed. The standalone application is source-complete for its current foundation and passes its own CI build; public standalone hosting remains blocked until the owner upgrades the Render plan or frees a service slot.

## Build and verification

- PixelWave CI: TypeScript type check, Vite production build, and Chromium smoke coverage for custom canvas creation, Pencil brush, eyedropper sampling, layers, creative looks, JPEG/WebP export, and layered project save/open.
- TIKORA CI: initializes the PixelWave submodule during prebuild, then runs the existing application checks and production build.
- Android delivery: TIKORA's existing Android workflow includes the integrated feature in the web bundle. A successful Android package build must be confirmed from the workflow run before claiming an installable artifact.
