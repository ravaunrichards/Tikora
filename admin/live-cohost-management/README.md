# LIVE co-host administration

This directory is reserved for privileged support and moderation controls for co-host sessions. The creator-facing host controls are implemented in `apps/web/src/features/cohost/LiveHub.tsx`; the admin console is not yet implemented.

Planned admin actions must be audited and must not bypass account-status, block, or role-capacity enforcement. Use server-side authorization and immutable audit events before enabling moderation actions.
