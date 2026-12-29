# TIKORA Studio integration

## Menu placement
TIKORA Studio is integrated under More → Music & DJ → TIKORA Studio. It is a separate route from the existing Creator Studio screen (screen ID studio), and does not replace or rename Creator Studio or MixWave.

## Application architecture
- The host is the existing TIKORA React/Vite application.
- Source module: ravaunrichards/Tikora_Studio, linked at modules/Tikora_Studio.
- Materials/reference library: ravaunrichards/Tikora_Studio_Materials.
- Authentication: existing TIKORA Supabase session; sign-in is required before opening the workspace.
- Audio asset browser: existing authenticated AudioLibrary component.
- Video editing: existing MediaVideoEditor component.
- Artwork editing: existing MediaPhotoEditor component.
- Media storage and upload conventions remain the existing TIKORA private media system; this Studio slice exports files to user-selected browser destinations and does not add a new storage bucket or database schema.
- Music and video editing are separate workspaces.

## Infrastructure boundary
No new Render service, Render worker, static site, domain, database, or independent authentication system is created for TIKORA Studio. The feature is compiled into the existing TIKORA frontend deployment. Existing media-processing services remain unchanged.

## Current implemented browser capabilities
- Audio file import and decode using the browser Web Audio API.
- Microphone capture using MediaRecorder where supported.
- Synchronized multi-track stereo playback.
- Per-track gain, pan, mute, solo and three-band EQ.
- Master-bus dynamics compression.
- Offline stereo 48 kHz 16-bit PCM WAV mixdown.
- Browser-local project persistence using IndexedDB, including source media blobs, session metadata and track settings.
- Existing TIKORA video editor reused for video capture, trim, visual looks, aspect ratios, templates, transitions, voiceover and browser-supported export.
- Existing TIKORA photo editor reused for cover/thumbnail crop and filters.
- Existing verified TIKORA audio library reused for sound browsing.

## Known capability boundaries
This is an initial functional production foundation, not yet a full desktop DAW replacement. MIDI sequencing, virtual instrument hosting, tempo-aware time stretching, advanced mastering processors, plugin hosting, native ASIO/Core Audio/JACK routing, multichannel export, full multitrack video editing, guaranteed MP4/H.264 encoding, layered graphic design and complete course lesson content remain unimplemented. Browser-local projects are device/browser-specific and do not automatically sync to TIKORA cloud storage.
