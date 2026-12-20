# Tikora clean-slate infrastructure rebuild

This is a parallel rebuild foundation. Existing production resources remain untouched until the replacement is implemented, tested, and accepted.

- Node.js 22+; no runtime dependencies.
- Each Render service runs the same bootstrap with a distinct SERVICE_ROLE.
- GET /health and GET /ready are health endpoints.
- GET /v1/service-info reports the role and explicitly marks feature implementation as foundation-only.

Planned boundaries: API gateway; identity; social; live session orchestration (LiveKit); messaging; media; commerce/wallet/payments; notifications; moderation; admin.

The Blueprint provisions service shells only. Product endpoints, database schemas, LiveKit flows, payment processing, messaging, and media pipelines are not yet implemented and must be built and tested before production traffic is routed.

No existing Render service, Supabase project, storage bucket, user data, wallet balance, payment record, or production configuration is deleted or modified by this branch.
