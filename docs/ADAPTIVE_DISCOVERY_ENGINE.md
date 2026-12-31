# TIKORA Adaptive Discovery Engine

## Purpose

The Adaptive Discovery Engine improves the existing For You and Explore ranking without replacing TIKORA's established discovery, privacy, or creator-follow systems.

## Personalization signals

The server-side ranking combines:
- Explicit user-selected interests, including broad categories and custom terms.
- Explicit content-style preferences selected by the user (Funny, Uplifting, Calm, Learning, Energetic, Creative).
- The signed-in user's own recent meaningful post views, likes, bookmarks, reposts, and comments.
- Recency, aggregate engagement quality, creator-follow relationships, and conservative suspicious-engagement down-ranking.

Recent user activity is aggregated into topic affinity at query time. The system does not use private messages, camera frames, microphone audio, facial-expression analysis, inferred mental-health states, or hidden emotion labels.

## Content understanding

A server-side category matcher recognizes common vocabulary and aliases across post topic, caption/body, and hashtags. It is a deterministic taxonomy and ranking layer; it is not represented as a connected third-party LLM or embedding model. A future semantic model must be separately evaluated, privacy-reviewed, and configured with real provider credentials before it can be described as active.

## Diversity and safety

For You, Explore, and Trending apply a creator-frequency penalty after the first result from a creator, helping the feed introduce more eligible creators. Following and Friends retain chronological ordering. All feed variants preserve account status, block, private-account, audience visibility, feedback, and pagination safeguards. Personalization opt-out disables viewer-specific interest, content-vibe, relationship, and history-affinity multipliers and gates all five personal-history signal queries, while retaining platform safety and aggregate ranking integrity.

## Preferences

Users can:
- Select supported interests and enter custom topics.
- Select up to three content-vibe preferences.
- Enable or disable personalization.
- Reset recommendation preferences.
- Mark a post Not interested or Hide creator.

Content-vibe preferences are explicit content choices, not emotional diagnoses or measurements. Users may change or clear them at any time.

## Migration and release

Migration `252_Tikora_Adaptive_Discovery_Engine.sql` adds the preference field and server functions. It is registered in `supabase/migration-manifest.json`. Run the repository's standard disposable Supabase migration replay and CI suite. Do not apply this migration to production until the existing hosted migration-history reconciliation and normal release approval are complete. Do not reset or destructively modify production data.
