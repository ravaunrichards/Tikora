# TIKORA Integration Contract

- Main TIKORA remains the production source of truth.
- This library supplies stable asset IDs, metadata and approved runtime paths; it does not introduce a new identity provider, wallet, gift ledger, storage project or payment system.
- Use existing TIKORA authenticated sessions, Supabase project, private media storage and server-side authorization.
- LIVE gift animation events may be emitted only after the existing server-side gift transaction is verified and committed. Client-supplied fake gift events must never trigger premium gift assets.
- Keep sender, recipient, room, transaction and event IDs attached to the animation event; enforce idempotency and deterministic ordering.
- Asset failures must degrade to a lightweight approved fallback and must never interrupt LIVE video/audio.
- Support queueing, priority, combo aggregation, concurrent senders, mute, reduced motion, low-memory mode and mobile data constraints.
- Preserve all existing gift pricing, wallet balance, payment configuration, ledger, and security controls.
- Admin asset uploads require authorization, MIME/type validation, malware scanning, provenance, license review, versioning and audit history.
- Theme, wallpaper, audio, character and icon domains keep their established source-of-truth repositories. This library may index their approved asset IDs but must not create duplicate catalogs.
