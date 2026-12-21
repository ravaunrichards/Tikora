# Sound

## Status: catalogue foundation implemented; assets still required

No standalone real audio recordings are currently indexed or installed. Do not count synthesized interface cues as authentic audio.

The production catalogue and secure private storage contract are defined in `supabase/migrations/20261221130000_unified_real_audio_library.sql`. The user-facing browser is integrated into Settings and Privacy through `src/AudioLibrary.tsx`.

An asset may appear in the user library only after an operator has verified the individual source page and licence, downloaded the original file lawfully, checked its decoded audio properties and SHA-256, and recorded the provenance metadata. The database activation constraint blocks publication until verification, commercial-use and redistribution permissions, and required timestamps are present.

See [Real Audio Library operations](../../../../docs/REAL_AUDIO_LIBRARY.md) for acceptance requirements and remaining work.
