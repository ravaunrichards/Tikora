# TIKORA Brand and Identity Source of Truth

**Status:** Approved implementation contract. This document records the exact source assets and integration rules; it does not claim every service has already been migrated.

## Canonical source repository

All first-party TIKORA services must consume the approved assets from:

- Repository: `ravaunrichards/TIKORA_SOCIAL_PLATFORM_BRAND_KIT`
- Branch: `main`
- Repository URL: https://github.com/ravaunrichards/TIKORA_SOCIAL_PLATFORM_BRAND_KIT

Do not redraw, approximate, recolor, replace, regenerate, or independently redesign the TIKORA mark. Do not create a service-specific substitute logo.

## Exact master logo files

Use these exact source files without alteration:

- Full logo and wordmark: [TIKORA_EXACT_SOURCE_LOGO_WITH_WORDMARK.png](https://github.com/ravaunrichards/TIKORA_SOCIAL_PLATFORM_BRAND_KIT/blob/main/TIKORA_EXACT_SOURCE_LOGO_WITH_WORDMARK.png)
- Symbol only: [TIKORA_EXACT_SOURCE_SYMBOL_ONLY.png](https://github.com/ravaunrichards/TIKORA_SOCIAL_PLATFORM_BRAND_KIT/blob/main/TIKORA_EXACT_SOURCE_SYMBOL_ONLY.png)

Stable raw asset URLs for application use:

- `https://raw.githubusercontent.com/ravaunrichards/TIKORA_SOCIAL_PLATFORM_BRAND_KIT/main/TIKORA_EXACT_SOURCE_LOGO_WITH_WORDMARK.png`
- `https://raw.githubusercontent.com/ravaunrichards/TIKORA_SOCIAL_PLATFORM_BRAND_KIT/main/TIKORA_EXACT_SOURCE_SYMBOL_ONLY.png`

Usage:
- Use the exact full logo/wordmark in service headers, login/registration, loading and branded empty states where space permits.
- Use the exact symbol-only source for compact app icons, favicons and constrained square placements.
- Preserve original proportions and transparent/background treatment. Scale proportionally; never stretch or crop the mark.
- Platform-specific profile/cover/story export variants may be used only when they are exact assets already supplied in the brand-kit repository. They are placement exports, not permission to invent a new logo.

## One account profile across all first-party services

TIKORA Auth and the existing TIKORA Supabase project remain the only first-party identity provider. The existing `profiles.id` row keyed to `auth.users.id` is the canonical identity record.

Canonical identity fields include:
- `id`, `username`, `display_name`, `bio`
- `avatar_url`, `avatar_path`, `cover_url`, `cover_path`
- existing profile theme, wallpaper, privacy and public-profile fields already supported by the schema.

Rules:
1. Never create a second account, user directory, or independent identity profile for GameWave, MeetWave, Academy, Admin Centre, or another first-party service.
2. Feature-specific preferences and records may remain local to their feature, but identity fields must resolve from the canonical profile.
3. A profile edit in any authorized service writes to the canonical profile once; all other services refresh from the same record.
4. Use the existing canonical avatar resolver and private `tikora-media` storage signed-URL flow. Do not use a service's stale Auth metadata or demo avatar as the source of truth.
5. Use the existing versioned identity bridge for embedded/standalone feature sessions. Validate origin, source window, authenticated user ID, schema and profile revision. Never send privileged keys or long-lived bearer tokens to a browser or iframe.
6. On logout/account switch, clear cached profile data and media URLs to prevent cross-account leakage.
7. Respect existing profile visibility and privacy settings. Only approved public fields may be passed to feature surfaces.
8. Preserve user-uploaded profile photos. The TIKORA brand logo is the platform identity, not a replacement for each user's personal avatar.

## Required service coverage

Apply the same exact master logo and canonical identity contract to:
- Main TIKORA web and mobile app
- TIKORA Live Streaming
- MeetWave
- GameWave standalone and integrated surfaces
- Tikora Academy standalone and integrated surfaces
- TIKORA Admin Centre and administrator services
- Messaging, Community, Creator, Commerce and all other first-party modules.

Standalone first-party services must continue to authenticate through TIKORA and resolve the same profile. Standalone deployment does not authorize a separate logo or account system.

## Acceptance checks before merge/deploy

- [ ] All service logos match the exact source image files above (no lookalikes).
- [ ] Correct wordmark vs symbol-only placement is used without altering artwork.
- [ ] All first-party services use the same TIKORA Auth user ID.
- [ ] Profile identity fields resolve from the canonical `profiles` row.
- [ ] Profile updates propagate across embedded and standalone sessions.
- [ ] Logout and account switching clear stale identity/cache state.
- [ ] Privacy boundaries and iframe origin validation are tested.
- [ ] Existing features, user media, routes, and service deployments remain intact.
- [ ] CI passes in every affected repository before merge and deployment.

## Implementation status

This contract is added to the main TIKORA repository. It is not evidence that every standalone repository or deployed service has already been changed. Each affected codebase must be inspected, updated and tested against this contract before claiming full rollout.
