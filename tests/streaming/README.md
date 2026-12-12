# Streaming test coverage

Database migration CI validates co-host table creation, RLS, helper functions, privileged RPC grants, and the session visibility policy. Provider unit tests validate layout counts, participant role restrictions and LIVE join authorization.

Still required before production: browser-level two-device publishing/subscribing tests, audio-only permission tests, gaming screen-share tests, reconnect/token refresh tests, moderation interruption tests, and real LiveKit sandbox tests.
