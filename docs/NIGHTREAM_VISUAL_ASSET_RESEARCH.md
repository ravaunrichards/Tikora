# Nightream Premium Visual & Creator Asset Research

**Prepared:** 2026-12-29  
**Project:** TIKORA / Nightream  
**Purpose:** Improve Nightream's visual quality and creator discovery without copying another platform's protected media or weakening age, consent, privacy, or rights controls.

## 1. Research findings from public platform references

These are UX/product references only. They are not permission to copy source code, creator profiles, photographs, videos, branding, or listings.

- **Pornhub / Fanhub creator profile guidance** — creator profile details, avatar/profile customization, external creator links, and recommendations for discovery. Reference: https://help.pornhub.lifestyle/hc/en-us/articles/47332321848083-Consolidate-your-Site-Links-with-Fanhub
- **RedTube** — may be reviewed manually for high-level navigation and content-discovery patterns only. Do not scrape or reuse creator media, profile details, thumbnails, or videos.
- **Atlas Escorts Jamaica** — at most a directory-layout reference (search/filter/listing-card patterns). Do not import escort listings, identities, photographs, contact details, or paid in-person service workflows. Nightream's approved product scope excludes escort booking and in-person sexual services.
- **Creator-platform product patterns** — public product references emphasize creator profiles, searchable galleries, subscriptions, messaging, live sessions, tipping, and creator/admin dashboards. References: https://www.phpfox.com/adult-creator-community/ and https://adultcreative.com/social-web-design/
- **Profile customization and creator control** — recent coverage of JustFor.fans describes more customizable creator profiles, fan homepage, store, direct messaging, custom clips, and live shows. Reference: https://caszin.com/en/justfor-fans-new-streaming-look-for-profiles-fan-homepage-and-store/

## 2. Visual direction for Nightream

Use a premium editorial / luxury creator-network aesthetic rather than an escort-directory or spammy tube-site appearance:

- Dark charcoal/black base with restrained champagne-gold and muted plum accents.
- Strong editorial typography, generous spacing, consistent image ratios, high-quality crops, subtle borders, and restrained motion.
- A living Discover page with editorial collections, verified creator spotlights, recently active creators, and clearly labelled categories.
- Creator cards should show a creator-approved stage name, verified status, creator-selected cover image, availability/live state only when supplied by a trusted service, and clear profile navigation.
- Support a broad and respectful range of adult creators: varied skin tones, cultures, ethnicities, body shapes, ages (all demonstrably 18+), gender expression, and presentation. Do not infer ethnicity or body details from image pixels or use stereotypes in ranking.
- Avoid fabricated people, synthetic identity claims, fake online states, fake viewer counts, fabricated reviews, and invented creator profiles.
- Public previews/covers should follow a platform-defined non-explicit preview policy. Explicit media, if legally approved and enabled, belongs only behind independently verified age assurance and server-side entitlement checks.

## 3. Existing repository audit lead

The linked repository `ravaunrichards/Official-Psd` contains 315 image assets. Filenames include entries such as `Jamaican-Beauty`, `Beautiful-Black-Girl-In-Dress`, `Blue-Beauty`, and multiple female/model-themed PNGs.

**Do not bulk-import these assets into Nightream yet.** The repository tree did not expose a LICENSE/COPYING/NOTICE file. Filenames do not prove the depicted person's age, identity, consent, copyright ownership, or commercial/adult-platform usage rights. An item named `Teen-Girl-56` was identified and must be quarantined/excluded; any ambiguous-age material is prohibited. All candidate assets require human review and documented rights clearance before publication.

Repository: https://github.com/ravaunrichards/Official-Psd

## 4. Lawful sourcing and rights workflow

Priority order:

1. Creator uploads their own media and grants Nightream a specific, recorded licence for the selected use.
2. Direct licence from the photographer/studio and every performer/rightsholder, with explicit adult-platform, promotional-preview, streaming, territory, duration, and sublicensing permissions.
3. A specialist library/vendor only where the exact asset licence explicitly allows adult-platform use and the required adult performer documentation is supplied.
4. Existing TIKORA repository assets only after verifying provenance, commercial rights, adult-platform permissions, and every identifiable person's age and release.

For every asset, record: source/owner; original URL or repository path; asset hash; copyright/licence evidence; permitted contexts (public preview, profile, paid gallery, live replay, promotion); territory; term; performer identity/age-verification reference; asset-specific consent/release; revocation/takedown state; and reviewer/audit timestamps. Keep identity documents and full releases in restricted storage, not public media tables.

Rights references:
- Adobe Stock model-release overview: https://helpx.adobe.com/stock/contributor/content-policies-guidelines/model-property-releases/model-release-overview.html
- Shutterstock publishing/legal documentation (including releases for recognizable people and sexually suggestive concepts): https://submit.shutterstock.com/help/en/articles/10617411-content-publishing-standards-legal-documentation
- Pond5 adult model-release requirements: https://contributor.pond5.com/getting-started/model-property-releases/?a=1
- SuperStock explains that a release is not unlimited permission and that the intended use/context still matters: https://www.superstock.com/page/model-releases

A generic stock or portrait licence must not be assumed to authorize pornography, sexualized use, adult subscription services, or endorsement. Get written confirmation for the exact Nightream use.

## 5. Implementation requirements

- Keep the existing TIKORA Supabase Auth session and canonical TIKORA profile untouched.
- Keep Nightream-specific creator profile, avatar, cover, media, and privacy settings separate.
- Build the Discover/creator-gallery presentation against a typed, server-supplied creator/media feed; do not hardcode sample people or remote third-party images.
- Add image/video loading states, responsive crop presets, accessible labels, reduced-motion support, and graceful empty/error states.
- Display verification badges only from a server-verified status; do not let the browser set them.
- Do not render adult media or enable member playback until independent age assurance, regional eligibility, performer verification/consent, media rights, moderation, and server-side authorization are all live.
- Keep payment, creator monetization, and adult LIVE disabled until the exact business model is approved in writing by each payment/streaming provider and required operational controls are deployed.
- No escort booking, paid in-person sexual-service marketplace, or imported escort listings.

## 6. Release gate

This research document is not an approval to publish any image or video. Before the visual gallery can go live, complete the rights/age/consent audit, implement the media registry and private delivery, verify age and region server-side, test cross-account access denial, and complete moderation/takedown operations. Preserve the current fail-closed Nightream production state until all gates are satisfied.
